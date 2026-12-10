import { faFlask } from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { Tippy } from "@ourworldindata/utils"

/**
 * Marks the panel as an experiment. Hovering, focusing or tapping it says
 * what that means and where to send feedback.
 */
export function PerspectivesBetaFlag() {
    return (
        <Tippy
            appendTo={() => document.body}
            content={
                <div className="perspectives-beta-flag__tooltip">
                    <p>
                        <strong>This is an experimental feature.</strong> We are
                        trying out new ways to explore our charts. It appears on
                        a few pages and for some visitors only, so you may not
                        see it everywhere or every time.
                    </p>
                    <p>
                        <a href="/feedback">Tell us what you think</a>
                    </p>
                </div>
            }
            interactive
            placement="bottom-start"
            trigger="mouseenter focus click"
        >
            <button
                type="button"
                className="perspectives-beta-flag"
                aria-label="Beta: about this experimental feature"
            >
                <FontAwesomeIcon icon={faFlask} />
                Beta
            </button>
        </Tippy>
    )
}
