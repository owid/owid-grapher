import * as React from "react"
import { action, computed, makeObservable } from "mobx"
import { observer } from "mobx-react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faEye, faRightLeft, faPen } from "@fortawesome/free-solid-svg-icons"
import classnames from "clsx"
import { GrapherWindowType } from "@ourworldindata/types"
import {
    DEFAULT_GRAPHER_ENTITY_TYPE,
    DEFAULT_GRAPHER_ENTITY_TYPE_PLURAL,
} from "../core/GrapherConstants"
import {
    EntityLabelMode,
    EntityLabelParts,
    measureMenuToggleWidth,
    resolveEntityLabel,
} from "./controlsRow/ControlsRowHelpers"

export interface EntitySelectionManager {
    canHighlightEntities?: boolean
    canChangeEntity?: boolean
    canAddEntities?: boolean
    canChangeAddOrHighlightEntities?: boolean
    entityType?: string
    entityTypePlural?: string
    isEntitySelectorModalOrDrawerOpen?: boolean
    isOnChartTab?: boolean
    isOnMapTab?: boolean
    hideEntityControls?: boolean
    shouldShowEntitySelectorAs?: GrapherWindowType
    /** The reader collapsed the side panel; the toggle brings it back */
    canExpandEntitySelectorPanel?: boolean
    expandEntitySelectorPanel?: () => void
}

interface EntitySelectionLabel extends EntityLabelParts {
    icon: React.ReactElement
}

interface EntitySelectionToggleProps {
    manager: EntitySelectionManager
    labelMode: EntityLabelMode
}

@observer
export class EntitySelectionToggle extends React.Component<EntitySelectionToggleProps> {
    constructor(props: EntitySelectionToggleProps) {
        super(props)
        makeObservable(this)
    }

    static shouldShow(manager: EntitySelectionManager): boolean {
        const toggle = new EntitySelectionToggle({ manager, labelMode: "full" })
        return toggle.showToggle
    }

    static measureWidth(
        manager: EntitySelectionManager,
        entityLabel: EntityLabelMode
    ): number | undefined {
        const { showToggle, label } = new EntitySelectionToggle({
            manager,
            labelMode: entityLabel,
        })
        if (!showToggle || !label) return undefined
        return measureMenuToggleWidth(resolveEntityLabel(entityLabel, label))
    }

    @computed get showToggle(): boolean {
        const {
            isOnChartTab,
            isOnMapTab,
            hideEntityControls,
            shouldShowEntitySelectorAs,
            canChangeAddOrHighlightEntities,
        } = this.props.manager

        if (hideEntityControls) return false

        const shouldShowDrawer =
            shouldShowEntitySelectorAs === GrapherWindowType.drawer
        const shouldShowModal =
            shouldShowEntitySelectorAs === GrapherWindowType.modal

        if (isOnMapTab) return shouldShowDrawer

        return !!(
            isOnChartTab &&
            canChangeAddOrHighlightEntities &&
            (shouldShowModal || shouldShowDrawer) &&
            this.label
        )
    }

    @computed get label(): EntitySelectionLabel | null {
        const {
            entityType = "",
            entityTypePlural = "",
            canHighlightEntities,
            canChangeEntity,
            canAddEntities,
            isOnMapTab,
        } = this.props.manager

        if (isOnMapTab)
            return {
                action: "Select",
                entity: "countries",
                shouldKeepEntity: true,
                icon: <FontAwesomeIcon icon={faPen} />,
            }

        if (canHighlightEntities)
            return {
                action: "Select",
                ...splitDefaultEntityLabel(entityTypePlural),
                icon: <FontAwesomeIcon icon={faEye} />,
            }

        if (canChangeEntity)
            return {
                action: "Change",
                ...splitDefaultEntityLabel(entityType),
                icon: <FontAwesomeIcon icon={faRightLeft} />,
            }

        if (canAddEntities)
            return {
                action: "Edit",
                ...splitDefaultEntityLabel(entityTypePlural),
                icon: <FontAwesomeIcon icon={faPen} />,
            }

        return null
    }

    override render(): React.ReactElement | null {
        const { showToggle, label } = this
        const { isEntitySelectorModalOrDrawerOpen: active } = this.props.manager

        return showToggle && label ? (
            <div className="entity-selection-menu">
                <button
                    className={classnames("menu-toggle", { active })}
                    onClick={action((e): void => {
                        const { manager } = this.props
                        if (manager.canExpandEntitySelectorPanel)
                            manager.expandEntitySelectorPanel?.()
                        else manager.isEntitySelectorModalOrDrawerOpen = !active
                        e.stopPropagation()
                    })}
                    type="button"
                    data-track-note="chart_add_entity"
                    aria-label={resolveEntityLabel("full", label)}
                >
                    {label.icon}
                    <label className="label">
                        {resolveEntityLabel(this.props.labelMode, label)}
                    </label>
                </button>
            </div>
        ) : null
    }
}

/**
 * Splits the default entity type into a base and a droppable suffix
 * ("countries and regions" -> "countries" + " and regions")
 */
function splitDefaultEntityLabel(
    entity: string
): Pick<EntitySelectionLabel, "entity" | "entitySuffix"> {
    if (entity === DEFAULT_GRAPHER_ENTITY_TYPE_PLURAL)
        return { entity: "countries", entitySuffix: " and regions" }
    if (entity === DEFAULT_GRAPHER_ENTITY_TYPE)
        return { entity: "country", entitySuffix: " or region" }
    return { entity }
}
