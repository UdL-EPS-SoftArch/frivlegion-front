import { expect } from '@playwright/test';
import type { Frame, Page } from 'playwright';

/** The iframe of a minigame, once its FrivLegion SDK is loaded. */
export async function getGameFrame(page: Page, gameId: string): Promise<Frame> {
  const frameElement = page.locator(`iframe[src*="/minigames/${gameId}/"]`);
  await expect(frameElement).toBeVisible();
  const frame = await (await frameElement.elementHandle())!.contentFrame();
  if (!frame) throw new Error(`The iframe of ${gameId} has no frame`);
  await frame.waitForFunction(() => Boolean((window as unknown as { FrivLegionSDK?: unknown }).FrivLegionSDK));
  return frame;
}

type Sdk = {
  submitScore: (gameId: string, score: number) => void;
  saveState: (gameId: string, state: unknown) => void;
};

/** Sends a score from inside the game, through the real SDK, exactly like a minigame does. */
export async function emitScoreFromGame(page: Page, gameId: string, score: number): Promise<void> {
  const frame = await getGameFrame(page, gameId);
  await frame.evaluate(({ id, value }: { id: string; value: number }) => {
    (window as unknown as { FrivLegionSDK: Sdk }).FrivLegionSDK.submitScore(id, value);
  }, { id: gameId, value: score });
}

/** Saves a state from inside the game, through the real SDK. */
export async function emitStateFromGame(page: Page, gameId: string, state: unknown): Promise<void> {
  const frame = await getGameFrame(page, gameId);
  await frame.evaluate(({ id, value }: { id: string; value: unknown }) => {
    (window as unknown as { FrivLegionSDK: Sdk }).FrivLegionSDK.saveState(id, value);
  }, { id: gameId, value: state });
}

/**
 * Records, in every frame of the page (iframes included), the FRIVLEGION_* messages it receives,
 * in `window.__frivlegionMessages`. Installed before the frames' own scripts run.
 */
export async function recordBridgeMessages(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __frivlegionMessages: unknown[] };
    w.__frivlegionMessages = [];
    window.addEventListener('message', (event) => {
      const data = event.data as { type?: unknown; data?: unknown } | null;
      if (data && typeof data === 'object' && typeof data.type === 'string' && data.type.startsWith('FRIVLEGION_')) {
        w.__frivlegionMessages.push({ type: data.type, data: data.data, origin: event.origin });
      }
    });
  });
}

/** Messages of a type recorded inside the game's iframe. */
export async function messagesReceivedByGame(page: Page, gameId: string, type: string): Promise<{ data: unknown }[]> {
  const frame = await getGameFrame(page, gameId);
  return frame.evaluate((t: string) => {
    const all = (window as unknown as { __frivlegionMessages?: { type: string; data: unknown }[] }).__frivlegionMessages ?? [];
    return all.filter((m) => m.type === t);
  }, type);
}
