import { EntityName } from "@ourworldindata/types"
import { action, computed, makeObservable, observable } from "mobx"

export type AvailableEntityNamesProvider = () =>
    | ReadonlySet<EntityName>
    | undefined

export class SelectionArray {
    private readonly store: Set<EntityName> = new Set()
    private availableEntityNamesProvider:
        | AvailableEntityNamesProvider
        | undefined = undefined

    constructor(selectedEntityNames: EntityName[] = []) {
        makeObservable<
            SelectionArray,
            "store" | "availableEntityNamesProvider"
        >(this, {
            store: observable,
            availableEntityNamesProvider: observable.ref,
        })

        for (const name of selectedEntityNames) {
            this.store.add(name)
        }
    }

    @action.bound setAvailableEntityNamesProvider(
        provider: AvailableEntityNamesProvider | undefined
    ): void {
        this.availableEntityNamesProvider = provider
    }

    @computed get rawSelectedEntityNames(): EntityName[] {
        return [...this.store]
    }

    @computed get selectedEntityNames(): EntityName[] {
        const available = this.availableEntityNamesProvider?.()
        if (!available) return this.rawSelectedEntityNames
        return this.rawSelectedEntityNames.filter((name) => available.has(name))
    }

    @computed get hasSelection(): boolean {
        return this.numSelectedEntities > 0
    }

    @computed get isEmpty(): boolean {
        return !this.hasSelection
    }

    has(entityName: EntityName): boolean {
        if (!this.store.has(entityName)) return false
        const available = this.availableEntityNamesProvider?.()
        return !available || available.has(entityName)
    }

    @computed get numSelectedEntities(): number {
        return this.selectedEntityNames.length
    }

    @computed get selectedSet(): Set<EntityName> {
        return new Set(this.selectedEntityNames)
    }

    // Clears and sets selected entities
    @action.bound setSelectedEntities(entityNames: EntityName[]): this {
        this.clearSelection()
        return this.addToSelection(entityNames)
    }

    @action.bound addToSelection(entityNames: EntityName[]): this {
        for (const name of entityNames) this.selectEntity(name)
        return this
    }

    @action.bound clearSelection(): void {
        this.store.clear()
    }

    @action.bound toggleSelection(entityName: EntityName): this {
        return this.store.has(entityName)
            ? this.deselectEntity(entityName)
            : this.selectEntity(entityName)
    }

    @action.bound selectEntity(entityName: EntityName): this {
        this.store.add(entityName)
        return this
    }

    @action.bound deselectEntity(entityName: EntityName): this {
        this.store.delete(entityName)
        return this
    }

    @action.bound selectEntities(entityNames: EntityName[]): this {
        for (const name of entityNames) this.selectEntity(name)
        return this
    }

    @action.bound deselectEntities(entityNames: EntityName[]): this {
        for (const name of entityNames) this.deselectEntity(name)
        return this
    }
}
