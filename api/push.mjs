import { vercelHandler } from '../lib/http.mjs';
import { pushRoute } from '../lib/push.mjs';
export default vercelHandler(pushRoute);
