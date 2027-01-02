/*
 * Canonical contracts shared by the Web client and the API.
 *
 * api-design.md section 3 requires this package to stay free of React, React
 * Native, Hono, and Cloudflare dependencies, so both sides can import the same
 * schemas without inheriting the other side's runtime.
 *
 * zod is the runtime-schema library: types are inferred from the schemas
 * (z.infer) rather than declared by hand beside them, so a consumer cannot
 * drift into an incompatible handwritten copy of a contract.
 */

export {
  areaSchema,
  prefectureNamesIn,
  prefectures,
  regions,
  type Area,
  type Prefecture,
  type Region,
} from "./areas.ts";
export { addressSchema, type Address } from "./schemas/address.schema.ts";
export {
  postalCodeSchema,
  type PostalCode,
} from "./schemas/postal-code.schema.ts";
export {
  apiErrorCodeSchema,
  type ApiErrorCode,
  apiErrorResponseSchema,
  type ApiErrorResponse,
} from "./schemas/api-error.schema.ts";
export { sharedArea } from "./shared-area.ts";
export { shareOnXHref } from "./share-on-x.ts";
