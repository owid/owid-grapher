import { DateFilter, formatDateFilter } from "./dateFilter.js"
import { DateFilterDropdown } from "./DateFilterDropdown.js"

/** A date column's filter, for a table whose filters are kept in its search */
export function dateFilterColumn(
    filter: DateFilter | undefined,
    onChange: (filter: DateFilter | undefined) => void
) {
    return {
        filteredValue: filter ? [formatDateFilter(filter)] : null,
        // So it opens with the search's filter, not its last choice
        filterDropdownProps: { destroyOnHidden: true },
        filterDropdown: ({ close }: { close: () => void }) => (
            <DateFilterDropdown
                value={filter}
                onChange={onChange}
                close={close}
            />
        ),
    }
}
