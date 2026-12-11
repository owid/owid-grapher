import { Component } from "react"
import { observer } from "mobx-react"
import { observable, runInAction, makeObservable } from "mobx"
import { BindString, Toggle } from "./Forms.js"
import { Navigate } from "react-router"
import { AdminLayout } from "./AdminLayout.js"
import { AdminAppContext, AdminAppContextType } from "./AdminAppContext.js"
import { UserIndexMeta } from "./UserMeta.js"

@observer
export class UserEditPage extends Component<{ userId: number }> {
    static override contextType = AdminAppContext
    declare context: AdminAppContextType

    user: UserIndexMeta | undefined = undefined
    isSaved: boolean = false
    photoError: string | undefined = undefined

    constructor(props: { userId: number }) {
        super(props)

        makeObservable(this, {
            user: observable,
            isSaved: observable,
            photoError: observable,
        })
    }

    override render() {
        const { user, isSaved } = this
        if (!user) return null
        else if (isSaved) return <Navigate to="/users" replace />

        return (
            <AdminLayout>
                <main className="UserEditPage">
                    <BindString
                        label="Full Name"
                        field="fullName"
                        store={user}
                    />
                    <BindString
                        label="Photo"
                        field="photo"
                        store={user}
                        placeholder="e.g. firstname-lastname.jpg"
                        helpText="The filename of an image on the Images page. Data pages show it beside the datasets this person manages when their author page has no photo, or they have no author page."
                        errorMessage={this.photoError}
                    />
                    <Toggle
                        label="User has access"
                        value={user.isActive}
                        onValue={(v) => (user.isActive = v)}
                    />
                    <button
                        className="btn btn-success"
                        onClick={() => this.save()}
                    >
                        Update user
                    </button>
                </main>
            </AdminLayout>
        )
    }

    async save() {
        if (this.user) {
            const json = await this.context.admin.requestJSON<{
                success: boolean
                errorMessage?: string
            }>(`/api/users/${this.props.userId}`, this.user, "PUT")
            runInAction(() => {
                this.isSaved = json.success
                this.photoError = json.errorMessage
            })
        }
    }

    async getData() {
        const { admin } = this.context

        const json = await admin.getJSON(`/api/users/${this.props.userId}.json`)
        runInAction(() => {
            this.user = json.user
        })
    }

    override componentDidMount() {
        void this.getData()
    }
}
