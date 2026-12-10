#!/usr/bin/env bash
# Lists the changes on master since the last grapher release that touch the
# @ourworldindata/grapher package or the workspace packages bundled into it:
# one entry per pull request (or per commit pushed without one), with the PR
# number and title and the packages it touches.
#
# Usage: list-changes.sh [<since>] [<until>]
#   <since>  defaults to the latest grapher@* tag
#   <until>  defaults to origin/master
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

P="packages/@ourworldindata"
since="${1:-$(git tag -l 'grapher@*' --sort=-v:refname | head -1)}"
until="${2:-origin/master}"
if [ -z "$since" ]; then
    echo "No grapher@* tag found (run: git fetch origin --tags)" >&2
    exit 1
fi

# grapher, the workspace packages it bundles (its tsconfig references), and
# the build config shared by the published packages (tsdown.config-common.mts
# imports the root rolldown config). Tests are left out.
paths=(
    "$P/grapher" "$P/core-table" "$P/components" "$P/utils" "$P/types"
    "$P/tsdown.config-common.mts" "$P/tsconfig.tsdown.json"
    "rolldown.config-common.mts"
    ":(exclude)*.test.ts" ":(exclude)*.test.tsx" ":(exclude)*.bench.ts"
    ":(exclude)$P/*/packageTest"
)

# Files a commit changed within those paths, relative to packages/@ourworldindata.
# Merge commits are compared to their first parent, i.e. they show the whole PR.
changed_files() {
    git show --diff-merges=first-parent --format= --name-only "$1" -- "${paths[@]}" |
        sed "s#^$P/##"
}

shas=$(git log --first-parent --format=%h "$since..$until" -- "${paths[@]}")

# First pass: find each commit's PR, so that the commits of a rebase-merged PR
# end up in one entry. Lines are "<key>\t<sha>\t<title>", key = PR number or sha.
entries=$(mktemp)
trap 'rm -f "$entries"' EXIT
for sha in $shas; do
    subject=$(git log -1 --format=%s "$sha")
    number=""
    case "$subject" in
        "Merge pull request #"*)
            # GitHub puts the PR title into the merge commit's body
            number=$(echo "$subject" | sed -E 's/^Merge pull request #([0-9]+).*/\1/')
            title="$(git log -1 --format=%b "$sha" | head -1) (#$number)"
            ;;
        *"(#"[0-9]*")")
            number=$(echo "$subject" | sed -E 's/.*\(#([0-9]+)\)$/\1/')
            title="$subject"
            ;;
        *)
            # Rebase-merged, so the subject has no PR number: ask GitHub
            number=$(gh api "repos/owid/owid-grapher/commits/$sha/pulls" --jq '.[0].number // empty' 2>/dev/null || true)
            title="$subject${number:+ (#$number)}"
            ;;
    esac
    printf '%s\t%s\t%s\n' "${number:-$sha}" "$sha" "$title" >>"$entries"
done

echo "Changes in $since..$until"

# Second pass: one entry per key, in the order of its newest commit
for key in $(cut -f1 "$entries" | awk '!seen[$0]++'); do
    key_shas=$(awk -F'\t' -v k="$key" '$1 == k { print $2 }' "$entries")
    count=$(echo "$key_shas" | wc -l | tr -d ' ')
    first=$(echo "$key_shas" | head -1)
    title=$(awk -F'\t' -v k="$key" '$1 == k { print $3; exit }' "$entries")
    if [ "$count" -gt 1 ]; then
        # A rebase-merged PR: name it by its PR title, not its newest commit
        pr_title=$(gh pr view "$key" --json title --jq .title 2>/dev/null || true)
        if [ -n "$pr_title" ]; then title="$pr_title (#$key)"; fi
        title="$title [$count commits]"
    fi

    files=$(for sha in $key_shas; do changed_files "$sha"; done | sort -u)
    touched=$(echo "$files" | cut -d/ -f1 | sort | uniq -c | awk '{printf "%s(%s) ", $2, $1}')
    echo
    echo "$first $title"
    echo "    touches: $touched"

    # Entries that leave grapher and core-table alone are often site-only:
    # show their files, so that they can be judged without another command
    if ! echo "$files" | grep -qE '^(grapher|core-table)/'; then
        echo "$files" | head -8 | sed 's/^/    - /'
        nfiles=$(echo "$files" | wc -l)
        if [ "$nfiles" -gt 8 ]; then echo "    - … ($((nfiles - 8)) more)"; fi
    fi
done
