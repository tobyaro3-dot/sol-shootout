import { vercelHandler } from '../lib/http.mjs';
import { friendsRoute } from '../lib/friends.mjs';
export default vercelHandler(friendsRoute);
