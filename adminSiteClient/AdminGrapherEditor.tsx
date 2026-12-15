import * as React from "react"
import { UnsavedChangesPrompt } from "./UnsavedChangesPrompt.js"
import { ADMIN_BASE_URL, CATALOG_URL } from "../settings/clientSettings.mjs"
import { AdminAppContext } from "./AdminAppContext.js"
import { GrapherEditor, GrapherEditorProps } from "./GrapherEditor.js"
import {
    adminDetailsProvider,
    adminIndicatorStore,
    adminIndicatorUrl,
} from "./adminEditorProviders.js"

export function AdminGrapherEditor(
    props: Omit<
        GrapherEditorProps,
        | "store"
        | "details"
        | "catalogUrl"
        | "adminBaseUrl"
        | "indicatorUrl"
        | "syncTabWithUrl"
        | "onModifiedChange"
    >
): React.ReactElement {
    const { admin } = React.useContext(AdminAppContext)
    const store = React.useMemo(() => adminIndicatorStore(admin), [admin])
    const details = React.useMemo(() => adminDetailsProvider(admin), [admin])
    const [isModified, setIsModified] = React.useState(false)
    return (
        <>
            <UnsavedChangesPrompt when={isModified} />
            <GrapherEditor
                {...props}
                store={store}
                details={details}
                catalogUrl={CATALOG_URL}
                adminBaseUrl={ADMIN_BASE_URL}
                indicatorUrl={adminIndicatorUrl}
                syncTabWithUrl
                onModifiedChange={setIsModified}
            />
        </>
    )
}
