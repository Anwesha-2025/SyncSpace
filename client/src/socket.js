import { SERVER_URL } from "./config";

import { io } from "socket.io-client";

const socket = io(SERVER_URL, {
    autoConnect: false,
    transports: ["websocket"]
});

export default socket;
