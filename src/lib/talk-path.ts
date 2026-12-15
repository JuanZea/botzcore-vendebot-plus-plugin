import type { Talk } from '../kit.ts';

type Session = Pick<Talk, 'bot' | 'session'>;

// Los dos identificadores señalan la sesión en botzcore sin llevar el nombre del cliente en la dirección.
export const talkKey = ({ bot, session }: Session) => `${bot}/${session}`;
export const talkPath = (talk: Session) => `conversaciones/${talkKey(talk)}`;
