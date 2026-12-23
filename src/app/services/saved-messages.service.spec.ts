import { TestBed } from '@angular/core/testing';
import { SavedMessagesService } from './saved-messages.service';

describe('SavedMessagesService', () => {
  beforeEach(() => localStorage.removeItem('saved-messages'));
  afterEach(() => localStorage.removeItem('saved-messages'));

  it('should keep messages across visits, newest first and each once', () => {
    const service = TestBed.inject(SavedMessagesService);
    service.add('A1Z', 'Smith');
    service.add('A2Z', 'Jones');
    service.add('A1Z', 'Smith');

    TestBed.resetTestingModule();
    const saved = TestBed.inject(SavedMessagesService).saved();
    expect(saved.map(message => message.code)).toEqual(['A1Z', 'A2Z']);
    expect(saved[0].saved).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('should remove one', () => {
    const service = TestBed.inject(SavedMessagesService);
    service.add('A1Z', 'Smith');
    service.remove('A1Z');
    expect(service.saved()).toEqual([]);
  });

  it('should start empty when what is stored makes no sense', () => {
    for (const stored of ['nope', '{}', '[null, {"code": 1}]']) {
      localStorage.setItem('saved-messages', stored);
      TestBed.resetTestingModule();
      expect(TestBed.inject(SavedMessagesService).saved()).toEqual([]);
    }
  });
});
