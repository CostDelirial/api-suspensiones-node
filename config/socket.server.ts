import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import logger from '../lib/logger';
import JWTUtil from '../src/utils/jwt.util';
import { env } from './env';

const jwtUtil = new JWTUtil();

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

        // Solo clientes con sesión: el front manda el JWT en `auth.token` al conectar.
        // Mismo criterio que el middleware HTTP (firma, vigencia y ficha en el payload).
        this.io.use((socket, next) => {
            const token = socket.handshake.auth?.token;
            const decoded = typeof token === 'string' ? jwtUtil.decodeToken(token) : null;
            if (!decoded?.payload?.ficha) {
                return next(new Error('unauthorized'));
            }
            socket.data.user = decoded.payload;
            next();
        });

        this.io.on('connection', (socket) => {
            logger.info(`Socket conectado: ${socket.id} (ficha ${socket.data.user?.ficha})`);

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
