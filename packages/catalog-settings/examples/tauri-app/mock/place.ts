// Where the stand-in server is, and the one key it takes. The server and the
// example both read them here.

const port = 8787;
const origin = `http://localhost:${port}`;
const standInKey = "mock-key";

export { origin, port, standInKey };
