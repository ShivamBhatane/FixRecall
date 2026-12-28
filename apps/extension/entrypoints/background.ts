import { browser, type Browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';

import { buildPendingCapture } from '../lib/domain';
import { setPendingCapture } from '../lib/storage';

const MENU_ID = 'fixrecall-save-selection';

async function readPageTitle(tabId: number): Promise<string> {
  try {
    const results = await browser.scripting.executeScript({
      target: { tabId },
      func: () => document.title,
    });
    const title = results[0]?.result;
    return typeof title === 'string' ? title : '';
  } catch (error) {
    console.warn('[FixRecall] Could not read the page title.', error);
    return '';
  }
}

async function captureSelection(
  info: Browser.contextMenus.OnClickData,
  tabId: number,
  openPanel: Promise<void>,
): Promise<void> {
  const pageTitle = await readPageTitle(tabId);
  const capture = buildPendingCapture({
    selectionText: info.selectionText,
    pageTitle,
    pageUrl: info.pageUrl,
  });

  await setPendingCapture(capture);
  await openPanel;
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(() => {
    void browser.contextMenus
      .removeAll()
      .then(() =>
        browser.contextMenus.create({
          id: MENU_ID,
          title: 'Save to FixRecall',
          contexts: ['selection'],
        }),
      )
      .catch((error) => {
        console.warn('[FixRecall] Could not create the context menu.', error);
      });

    void browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((error) => {
      console.warn('[FixRecall] Could not configure the side panel action.', error);
    });
  });

  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== MENU_ID) return;

    const tabId = tab?.id;
    if (tabId === undefined) return;

    // Call open() right away so Chrome still sees the user gesture.
    const openPanel = browser.sidePanel.open({ tabId }).catch((error) => {
      console.warn('[FixRecall] Could not open the side panel.', error);
    });

    void captureSelection(info, tabId, openPanel).catch((error) => {
      console.error('[FixRecall] Could not capture the selected text.', error);
    });
  });
});
