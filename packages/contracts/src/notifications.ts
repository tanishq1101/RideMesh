export type NotificationStatus =
  | 'PENDING'
  | 'SENT'
  | 'DELIVERED'
  | 'FAILED'
  | 'READ';

export interface NotificationView {
  notificationId: string;
  channel: 'IN_APP' | 'PUSH_SANDBOX';
  templateKey: string;
  title: string;
  message: string;
  rideId: string | null;
  status: NotificationStatus;
  createdAt: string;
  readAt: string | null;
  sandbox: boolean;
}

export interface RegisterPushTokenRequest {
  pushToken: string;
}
