import { Injectable } from '@nestjs/common';
import { Server } from 'socket.io';

@Injectable()
export class RealtimeService {
  private server: Server;

  setServer(server: Server) {
    this.server = server;
  }

  emitEventUpdate(eventId: string, data: any) {
    if (this.server) {
      this.server.to(`event-${eventId}`).emit('event:updated', data);
      this.server.emit('event:updated', data); // Broadcast to all clients
    }
  }

  emitBookingConfirmed(userId: string, bookingData: any) {
    if (this.server) {
      this.server.to(`user-${userId}`).emit('booking:confirmed', bookingData);
    }
  }
}
