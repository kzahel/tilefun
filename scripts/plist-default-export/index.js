// GHSA-rwwr-mcmf-whxp is fixed only in plist >=5.0.1, which dropped the default
// export that the Electron packaging tools import. The root package.json overrides
// plist with this adapter. Remove it once those tools accept plist 5 themselves.
import { build, parse } from "plist-patched";

export { build, parse };
export default { build, parse };
