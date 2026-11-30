export interface ToggleSetting {
    label: string
    description: string
    tracking: string
    isOn: boolean
    toggle: () => void
}
