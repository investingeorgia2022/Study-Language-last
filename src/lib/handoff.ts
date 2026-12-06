// In-memory hand-off of confirmed text into the Reader (never persisted).
let pending: string | null = null;
export function sendToReader(text: string) { pending = text; }
export function takePendingText(): string | null { const t = pending; pending = null; return t; }
// Reader -> read-aloud coach in listen-then-repeat mode.
let shadow = false;
export function sendToShadow(text: string) { pending = text; shadow = true; }
export function takeShadow(): boolean { const s = shadow; shadow = false; return s; }
// Scanned real-world text -> AI teacher role-play scene.
let scene: string | null = null;
export function sendScene(text: string) { scene = text; }
export function takeScene(): string | null { const s = scene; scene = null; return s; }
