import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'saved-messages';
const MAX_SAVED = 100;

export interface SavedMessage {
  /** The message itself, as its link carries it. */
  code: string;
  to: string;
  /** The day it was made, YYYY-MM-DD. */
  saved: string;
}

/**
 * The messages made in this browser, newest first. A message lives only in its link, so without this a lost tag
 * would mean writing it again.
 */
@Injectable({ providedIn: 'root' })
export class SavedMessagesService {
  private readonly messages = signal<SavedMessage[]>(readStored());
  readonly saved = this.messages.asReadonly();

  add(code: string, to: string): void {
    const now = new Date();
    const saved = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0')).join('-');
    this.store([{ code, to, saved }, ...this.messages().filter(message => message.code !== code)].slice(0, MAX_SAVED));
  }

  remove(code: string): void {
    this.store(this.messages().filter(message => message.code !== code));
  }

  private store(messages: SavedMessage[]): void {
    this.messages.set(messages);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // storage blocked: kept for this visit only
    }
  }
}

function readStored(): SavedMessage[] {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(stored)
      ? stored.filter(message => ['code', 'to', 'saved'].every(key => typeof message?.[key] === 'string'))
      : [];
  } catch {
    return [];
  }
}
