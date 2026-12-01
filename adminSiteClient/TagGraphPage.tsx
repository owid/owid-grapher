import * as React from "react"
import { observer } from "mobx-react"
import {
    observable,
    action,
    runInAction,
    toJS,
    computed,
    makeObservable,
} from "mobx"
import { AdminLayout } from "./AdminLayout.js"
import { TagGraph } from "@ourworldindata/utils"
import {
    AdminTagGraphNode,
    NormalizedTagGraph,
    TagGraphEdge,
    TagGraphTag,
} from "@ourworldindata/types"
import { TagBadge } from "./TagBadge.js"
import { AdminAppContext, AdminAppContextType } from "./AdminAppContext.js"
import {
    DndContext,
    DragEndEvent,
    pointerWithin,
    useDraggable,
    useDroppable,
} from "@dnd-kit/core"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faGrip } from "@fortawesome/free-solid-svg-icons"
import { AutoComplete, Button, Popconfirm, message } from "antd"
import { Link } from "react-router-dom"

function DraggableDroppable(props: {
    id: string
    children: React.ReactNode
    className?: string
    disableDroppable?: boolean
}) {
    const drag = useDraggable({
        id: props.id,
    })
    const { attributes, listeners, transform } = drag
    const shouldDisableDroppable = !!transform || props.disableDroppable
    const dragSetNodeRef = drag.setNodeRef
    const drop = useDroppable({
        id: props.id,
        disabled: shouldDisableDroppable,
    })
    const isOver = drop.isOver
    const dropSetNodeRef = drop.setNodeRef

    return (
        <div
            {...attributes}
            className={cx(props.className, {
                [`${props.className}--dragging`]: !!transform,
                [`${props.className}--hovering`]: !!isOver,
            })}
            id={props.id}
            style={{
                transform: transform
                    ? `translate3d(${transform.x}px, ${transform.y}px, 0)`
                    : "unset",
            }}
            ref={(element: HTMLElement | null) => {
                dragSetNodeRef(element)
                dropSetNodeRef(element)
            }}
        >
            {React.Children.map(props.children, (child) => {
                if (
                    React.isValidElement<TagGraphNodeContainerProps>(child) &&
                    child.type === TagGraphNodeContainer
                ) {
                    return React.cloneElement(child, {
                        // If this node is being dragged, prevent all its children from being valid drop targets
                        disableDroppable: shouldDisableDroppable,
                    })
                }
                return child
            })}
            <button className="grip-button" {...listeners}>
                <FontAwesomeIcon icon={faGrip} />
            </button>
        </div>
    )
}

interface AddChildFormProps {
    tags: readonly TagGraphTag[]
    label: string
    setChild: (parentId: number, childId: number) => void
    parentId: number
}

@observer
class AddChildForm extends React.Component<AddChildFormProps> {
    isAddingTag: boolean = false
    autocompleteValue: string = ""

    constructor(props: AddChildFormProps) {
        super(props)

        makeObservable(this, {
            isAddingTag: observable,
            autocompleteValue: observable,
        })
    }

    @action.bound private openForm() {
        this.isAddingTag = true
    }

    @action.bound private closeForm() {
        this.isAddingTag = false
        this.autocompleteValue = ""
    }

    @action.bound private setAutocompleteValue(value: string) {
        this.autocompleteValue = value
    }

    override render() {
        if (!this.isAddingTag) {
            return (
                <Button
                    onClick={this.openForm}
                    type="primary"
                    className="add-tag-button"
                >
                    {this.props.label}
                </Button>
            )
        }
        return (
            <form className="add-tag-form">
                <AutoComplete
                    autoFocus
                    className="add-tag-input"
                    value={this.autocompleteValue}
                    onChange={this.setAutocompleteValue}
                    options={this.props.tags.map((tag) => ({
                        value: tag.name,
                        label: tag.name,
                    }))}
                    showSearch={{
                        filterOption: (inputValue, option) => {
                            if (!option?.label) return false
                            return option.label
                                .toLowerCase()
                                .startsWith(inputValue.toLowerCase())
                        },
                    }}
                />
                <Button
                    onClick={() => {
                        const tag = this.props.tags.find(
                            (t) => t.name === this.autocompleteValue
                        )
                        if (!tag) return
                        this.props.setChild(this.props.parentId, tag.id)
                        this.closeForm()
                    }}
                    disabled={
                        !this.props.tags.some(
                            (t) => t.name === this.autocompleteValue
                        )
                    }
                >
                    Add
                </Button>
                <Button onClick={this.closeForm}>Cancel</Button>
            </form>
        )
    }
}

interface TagGraphNodeContainerProps {
    node: AdminTagGraphNode
    parentId: number
    tagGraph: TagGraph
    setWeight: (parentId: number, childId: number, weight: number) => void
    setChild: (parentId: number, childId: number) => void
    removeNode: (parentId: number, childId: number) => void
    disableDroppable?: boolean
}

@observer
class TagGraphNodeContainer extends React.Component<TagGraphNodeContainerProps> {
    constructor(props: TagGraphNodeContainerProps) {
        super(props)
        makeObservable(this)
        this.handleUpdateWeight = this.handleUpdateWeight.bind(this)
    }

    handleUpdateWeight(e: React.ChangeEvent<HTMLInputElement>) {
        const weight = Number(e.target.value)
        if (!Number.isFinite(weight)) return
        this.props.setWeight(this.props.parentId, this.props.node.id, weight)
    }

    // Coparents are the other parents of this node
    // e.g.
    //  Health -> Obesity
    //  Food and Agriculture -> Diet -> Obesity
    //  If we're on the Health -> Obesity node, coparents = [Diet]
    @computed get coparents(): TagGraphTag[] {
        return this.props.tagGraph
            .getParents(this.props.node.id)
            .filter((parent) => parent.id !== this.props.parentId)
    }

    @computed get addableTags(): TagGraphTag[] {
        const existingChildIds = new Set(
            this.props.node.children.map((child) => child.id)
        )
        return this.props.tagGraph.getAllTags().filter((tag) => {
            if (existingChildIds.has(tag.id)) return false
            return !this.props.tagGraph.wouldCreateCycle(
                this.props.node.id,
                tag.id
            )
        })
    }

    override render() {
        const { id, name, path, children, weight, isTopic } = this.props.node
        const serializedPath = path.join("-")
        return (
            // IDs can't start with a number, so we prefix with "node-"
            // Not using data- attributes because they don't work with DndContext
            <DraggableDroppable
                key={id}
                id={`node-${serializedPath}`}
                className="tag-box"
                disableDroppable={this.props.disableDroppable}
            >
                <TagBadge
                    tag={{ id, name }}
                    tagGraphRole={this.props.tagGraph.getRole(id)}
                />
                {isTopic ? (
                    <span
                        className="tag-box__is-topic"
                        title="This tag has a topic page"
                    >
                        ⭐️
                    </span>
                ) : null}
                {this.coparents.length > 0 ? (
                    <p>
                        This tag is also a child of:{" "}
                        {this.coparents.map((tag) => tag.name).join(", ")}
                    </p>
                ) : null}
                <div className="tag-box__controls-container">
                    <span className="tag-box__weight-control">
                        <label htmlFor={`weight-${serializedPath}`}>
                            Weight
                        </label>
                        <input
                            id={`weight-${serializedPath}`}
                            type="number"
                            value={weight}
                            onChange={this.handleUpdateWeight}
                        />
                    </span>
                    <AddChildForm
                        label="Add child"
                        parentId={id}
                        setChild={this.props.setChild}
                        tags={this.addableTags}
                    />
                    <Popconfirm
                        title={
                            <div>
                                <strong>
                                    Are you sure you want to remove this tag
                                    relationship?
                                </strong>
                                <div>
                                    Child tag relationships will also be removed
                                    unless they are referenced elsewhere.
                                </div>
                            </div>
                        }
                        onConfirm={() =>
                            this.props.removeNode(this.props.parentId, id)
                        }
                        okText="Yes"
                        cancelText="No"
                    >
                        <Button danger className="tag-box__delete-tag-button">
                            Remove
                        </Button>
                    </Popconfirm>
                </div>
                {children.map((childNode) => (
                    <TagGraphNodeContainer
                        key={childNode.id}
                        node={childNode}
                        parentId={id}
                        tagGraph={this.props.tagGraph}
                        setWeight={this.props.setWeight}
                        removeNode={this.props.removeNode}
                        setChild={this.props.setChild}
                        disableDroppable={this.props.disableDroppable}
                    />
                ))}
            </DraggableDroppable>
        )
    }
}

// "node-1-2-3" -> [1, 2, 3]
function getPath(elementId?: string): number[] {
    if (!elementId) return []
    return elementId.split("-").slice(1).map(Number)
}

@observer
export class TagGraphPage extends React.Component {
    static override contextType = AdminAppContext
    declare context: AdminAppContextType

    rootId: number | null = null
    tags: TagGraphTag[] = []
    edges: TagGraphEdge[] = []
    isSaving: boolean = false
    hasUnsavedChanges: boolean = false

    constructor(props: Record<string, never>) {
        super(props)

        makeObservable(this, {
            rootId: observable,
            tags: observable,
            edges: observable,
            isSaving: observable,
            hasUnsavedChanges: observable,
        })
    }

    @computed get tagGraph(): TagGraph | null {
        if (this.rootId === null) return null
        return new TagGraph({
            rootId: this.rootId,
            tags: this.tags,
            edges: this.edges,
        })
    }

    @computed get adminTree(): AdminTagGraphNode | null {
        return this.tagGraph?.toAdminTree() ?? null
    }

    @computed get nonAreaTags(): TagGraphTag[] {
        if (!this.tagGraph) return []
        const areaIds = new Set(this.tagGraph.getAreas().map((area) => area.id))
        return this.tags.filter((tag) => !areaIds.has(tag.id))
    }

    @action.bound setWeight(parentId: number, childId: number, weight: number) {
        if (!Number.isFinite(weight)) return
        this.edges = this.edges.map((edge) =>
            edge.parentId === parentId && edge.childId === childId
                ? { ...edge, weight }
                : edge
        )
        this.hasUnsavedChanges = true
    }

    @action.bound setChild(parentId: number, childId: number) {
        if (!this.tagGraph) return
        if (this.tagGraph.wouldCreateCycle(parentId, childId)) {
            void message.error("This operation would create a cycle")
            return
        }
        const alreadyExists = this.edges.some(
            (edge) => edge.parentId === parentId && edge.childId === childId
        )
        if (alreadyExists) {
            void message.error("This parent already has this child")
            return
        }
        this.edges = [...this.edges, { parentId, childId, weight: 100 }]
        this.hasUnsavedChanges = true
    }

    @action.bound removeNode(parentId: number, childId: number) {
        if (!this.tagGraph) return
        this.edges = this.tagGraph.removeEdgeAndPruneOrphans(parentId, childId)
        this.hasUnsavedChanges = true
    }

    @action.bound handleDragEnd(event: DragEndEvent) {
        if (!this.tagGraph) return

        const activeHtmlId = event.active.id as string
        const overHtmlId = event.over?.id as string
        if (!activeHtmlId || !overHtmlId) return

        const childPath = getPath(activeHtmlId)
        const newParentPath = getPath(overHtmlId)
        const childId = childPath.at(-1)
        const previousParentId = childPath.at(-2)
        const newParentId = newParentPath.at(-1)
        if (!childId || !previousParentId || !newParentId) return

        if (previousParentId === newParentId) return

        if (this.tagGraph.wouldCreateCycle(newParentId, childId)) {
            void message.error("This operation would create a cycle")
            return
        }

        const isDuplicateSibling = this.edges.some(
            (edge) => edge.parentId === newParentId && edge.childId === childId
        )
        if (isDuplicateSibling) {
            void message.error("This parent already has this child")
            return
        }

        this.edges = this.edges.map((edge) =>
            edge.parentId === previousParentId && edge.childId === childId
                ? { ...edge, parentId: newParentId }
                : edge
        )
        this.hasUnsavedChanges = true
    }

    @action.bound async saveTagGraph() {
        if (!this.tagGraph || this.isSaving) return
        this.isSaving = true
        try {
            await this.context.admin.requestJSON(
                "/api/tagGraph",
                { edges: toJS(this.edges) },
                "POST"
            )
            runInAction(() => {
                this.hasUnsavedChanges = false
                this.isSaving = false
            })
            void message.success("Tag graph saved")
        } catch (err) {
            runInAction(() => {
                this.isSaving = false
            })
            void message.error(
                err instanceof Error ? err.message : "Failed to save tag graph"
            )
        }
    }

    override render() {
        return (
            <AdminLayout title="Tag Graph">
                <main className="TagGraphPage">
                    <header className="page-header">
                        <h2>Tag Graph</h2>
                        <div>
                            <AddChildForm
                                tags={this.nonAreaTags}
                                parentId={this.rootId!}
                                setChild={this.setChild}
                                label="Add area"
                            />
                            <Button
                                type="primary"
                                loading={this.isSaving}
                                disabled={!this.hasUnsavedChanges}
                                onClick={this.saveTagGraph}
                            >
                                Save
                            </Button>
                        </div>
                    </header>
                    <p>
                        Drag and drop tags according to their hierarchy. Top
                        level tags should be areas. Tags are ordered by weight
                        (higher weights first) and then by name. To add a new
                        tag, visit the <Link to="/tags">tags page</Link>.
                    </p>
                    <DndContext
                        onDragEnd={this.handleDragEnd}
                        collisionDetection={pointerWithin}
                    >
                        <DraggableDroppable
                            id={`node-${this.rootId}`}
                            className="root-tag-box"
                        >
                            {this.tagGraph &&
                                this.adminTree?.children.map((node) => (
                                    <TagGraphNodeContainer
                                        key={node.id}
                                        node={node}
                                        parentId={this.adminTree!.id}
                                        tagGraph={this.tagGraph!}
                                        setWeight={this.setWeight}
                                        setChild={this.setChild}
                                        removeNode={this.removeNode}
                                    />
                                ))}
                        </DraggableDroppable>
                    </DndContext>
                </main>
            </AdminLayout>
        )
    }

    async getData() {
        const normalized =
            await this.context.admin.getJSON<NormalizedTagGraph>(
                "/api/tagGraph.json"
            )

        runInAction(() => {
            this.rootId = normalized.rootId
            this.tags = normalized.tags
            this.edges = normalized.edges
            this.hasUnsavedChanges = false
        })
    }

    override componentDidMount() {
        void this.getData()
    }
}
