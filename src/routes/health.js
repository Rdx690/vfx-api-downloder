import { json } from '../utils/response.js';
export default () => json({ success: true, status: 'ok', name: 'SOURAJITVFX DOWNLOADER API', time: new Date().toISOString() });
