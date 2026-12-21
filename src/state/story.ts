import { formatTime } from '../data/worldData';
import type { GameState } from '../types/game';

const letters: Record<string, [string, string, string]> = {
  st_keys: [
    'maureen_dm',
    'Maureen',
    'Saw the moving van at No. 13. Pop next door to No. 11 when you’ve put the boxes down. I’ve got the kettle on.',
  ],
  st_maureen: [
    'maureen_dm',
    'Maureen',
    'Rosa needs a hand at the café. Sort your PAN card in ID Wallet first. The Jobs app has full-time contracts if you fancy a regular spot.',
  ],
  st_first_shift: [
    'kettle_street',
    'Bev',
    'First pay packet! Come down to the Red Lion. Gary reckons he can win Wednesday’s quiz alone. Please prove him wrong.',
  ],
  st_quiz: [
    'family',
    'Mum',
    'Give yourself a night off cooking, love. Scran delivers to your door. Your supper will be in the fridge when you get in.',
  ],
  st_scran: [
    'family',
    'Liam',
    'Seen the sofas on Doorstep? Get something comfy and place it in the flat. I’m claiming the window seat.',
  ],
  st_furnish: [
    'family',
    'Dad',
    'LOOKS LIKE HOME. If you need wheels for work, try the second-hand lot on Westbrook Avenue. Check the price before signing.',
  ],
  st_car: [
    'family',
    'Liam',
    'Nice wheels. Time for a phone upgrade? Check the Phone Store before you spend all your change on petrol.',
  ],
  st_phone: [
    'kettle_street',
    'Bev',
    'Sandra has a vacancy on Coastway Rail. Sign on at the station and serve five stops to finish a turn.',
  ],
  st_train: [
    'maureen_dm',
    'Maureen',
    'From a doorstep chat to driving a train! The High Street has units to let if you’ve been thinking of opening a place of your own.',
  ],
  st_business: [
    'kettle_street',
    'Bev',
    'You’ve got regulars already! Sheila at Hutch & Hay is looking for a good home for a little one.',
  ],
  st_pet: [
    'maureen_dm',
    'Maureen',
    'Now you know the neighbourhood, have a say in it. Check the council for local votes and permits.',
  ],
  st_council: [
    'family',
    'Dad',
    'Consider the next place carefully. Check Hopkins for homes you could own and let out. Leave room for bills.',
  ],
  st_landlord: [
    'family',
    'Mum',
    'You’ve come a long way from that little flat. Keep up with the bills and see what the bank offers when your credit reaches 900.',
  ],
  st_infinity: [
    'family',
    'Liam',
    'So when are we coming over? Hopkins has the big houses listed. A villa with room for all of us would do nicely.',
  ],
  st_villa: [
    'maureen_dm',
    'Maureen',
    'You’ll always have a seat at my kitchen table. Bring everyone round for tea one Sunday, will you?',
  ],
};
export function storyMessages(s: GameState, steps: string[]) {
  const time = formatTime(s.hour, s.minute);
  return s.natterThreads.map((thread) => {
    const incoming = steps
      .filter((id) => letters[id]?.[0] === thread.id && !thread.messages.some((m) => m.id === 'story_' + id))
      .map((id) => ({ id: 'story_' + id, sender: letters[id][1], text: letters[id][2], time }));
    return incoming.length
      ? { ...thread, unread: thread.unread + incoming.length, messages: [...thread.messages, ...incoming] }
      : thread;
  });
}
