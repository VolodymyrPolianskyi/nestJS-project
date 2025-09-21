import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { RealtimeService } from './realtime.service';

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
  namespace: '/events',
})
export class RealtimeGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  constructor(
    private jwtService: JwtService,
    private realtimeService: RealtimeService,
  ) {}

  afterInit(server: Server) {
    this.realtimeService.setServer(server);
    console.log('WebSocket server initialized');
  }

  async handleConnection(client: Socket) {
    try {
      // Optional authentication for WebSocket
      const token = client.handshake.auth?.token;
      if (token) {
        const payload = this.jwtService.verify(token);
        client.data.userId = payload.sub;
        client.join(`user-${payload.sub}`);
      }
      console.log(`Client connected: ${client.id}`);
    } catch (error) {
      console.log('WebSocket connection failed:', error.message);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('presence:subscribe')
  handleSubscribeToEvents(client: Socket, eventIds: string[]) {
    // Subscribe client to specific event rooms for real-time updates
    eventIds.forEach(eventId => {
      client.join(`event-${eventId}`);
    });
    
    return { status: 'subscribed', events: eventIds };
  }

  @SubscribeMessage('presence:unsubscribe')
  handleUnsubscribeFromEvents(client: Socket, eventIds: string[]) {
    eventIds.forEach(eventId => {
      client.leave(`event-${eventId}`);
    });
    
    return { status: 'unsubscribed', events: eventIds };
  }
}