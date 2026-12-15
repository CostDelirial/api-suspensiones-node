import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import logger from '../lib/logger';
import { env } from './env';

export default class SocketServer {
    private port: number;
    private httpServer: http.Server;
    public io: SocketIOServer;

    private static _instance: SocketServer;

    private constructor() {
        this.port = env.socketPort;
        this.httpServer = http.createServer();

        this.io = new SocketIOServer(this.httpServer, {
            cors: {
                origin: env.corsOrigins,
                methods: ['GET', 'POST'],
            },
        });

        this.io.on('connection', (socket) => {
            logger.info(`Socket conectado: ${socket.id}`);

            socket.on('disconnect', () => {
                logger.info(`Socket desconectado: ${socket.id}`);
            });
        });
    }

    public static get instance(): SocketServer {
        if (!this._instance) {
            this._instance = new SocketServer();
        }
        return this._instance;
    }

    start(): Promise<void> {
        return new Promise((resolve, reject) => {
            this.httpServer.once('error', reject);
            this.httpServer.listen(this.port, () => {
                logger.info(`Socket Server corriendo en el puerto ${this.port}`);
                resolve();
            });
        });
    }

    stop(): Promise<void> {
        return new Promise((resolve) => this.io.close(() => resolve()));
    }
}
