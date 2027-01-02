import { generatorText } from "../lib/generator-text";
import { LinkFailureAlert } from "./LinkFailureAlert";

/**
 * Says that an address could not be opened in a map.
 * @param {object} props - What useExternalMap reports.
 * @param {boolean} props.failed - Whether the last attempt failed.
 * @param {number} props.failureCount - How many attempts have failed.
 */
export const MapFailureAlert = (props: {
  failed: boolean;
  failureCount: number;
}) => (
  <LinkFailureAlert
    heading={generatorText.mapFailureHeading}
    body={generatorText.mapFailureBody}
    {...props}
  />
);
