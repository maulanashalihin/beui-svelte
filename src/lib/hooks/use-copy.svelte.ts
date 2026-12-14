/** How long the copied state holds after a copy, in ms. */
const COPIED_MS = 1600;

/**
 * A copy action and a `copied` flag that holds for a moment after it works.
 * Port of beUI React's `useCopy()`.
 *
 * `copy` runs `onCopy` when given, else writes `text` to the clipboard. The
 * flag turns on only once that succeeded: no clipboard (an insecure origin),
 * a refused write or a throwing `onCopy` leave it off rather than claiming a
 * copy that never happened.
 */
export function useCopy(getter: () => {
	text?: string;
	onCopy?: () => void | Promise<void>;
}) {
	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => () => clearTimeout(timer));

	async function copy() {
		const { text, onCopy } = getter();
		try {
			if (onCopy) await onCopy();
			else if (text !== undefined && navigator.clipboard) {
				await navigator.clipboard.writeText(text);
			} else return;
		} catch {
			return;
		}
		copied = true;
		clearTimeout(timer);
		timer = setTimeout(() => (copied = false), COPIED_MS);
	}

	return {
		get copied() {
			return copied;
		},
		copy
	};
}
