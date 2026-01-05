import { onMessage, sendMessage } from 'webext-bridge/background'
import type { Tabs } from 'webextension-polyfill'
import { extractTargetUrl, isUrlMatchPattern, redirectRules, redirectRulesReady } from '~/logic/redirectRules'

// only on dev mode
if (import.meta.hot) {
  // @ts-expect-error for background HMR
  import('/@vite/client')
  // load latest content script
  import('./contentScriptHMR')
}

// remove or turn this off if you don't use side panel
const USE_SIDE_PANEL = true

// to toggle the sidepanel with the action button in chromium:
if (USE_SIDE_PANEL) {
  // @ts-expect-error missing types
  browser.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error: unknown) => console.error(error))
}

browser.runtime.onInstalled.addListener((): void => {
  // eslint-disable-next-line no-console
  console.log('Extension installed')
})

// URL 重定向逻辑
// 等待存储数据加载完成后再添加监听器
const setupNavigationListener = () => {
  // 移除可能存在的旧监听器
  browser.webNavigation.onBeforeNavigate.removeListener(handleBeforeNavigate)

  // 添加新监听器
  browser.webNavigation.onBeforeNavigate.addListener(handleBeforeNavigate)
}

// 导航事件处理函数
const handleBeforeNavigate = async (details) => {
  // 跳过空 URL 或非 HTTP/HTTPS URL
  if (!details.url || !details.url.startsWith('http')) {
    return
  }

  console.log('Redirect Cleaner: Processing URL:', details.url)
  console.log('Redirect Cleaner: Current rules:', redirectRules.value)

  // 检查是否匹配任何启用的规则
  for (const rule of redirectRules.value) {
    if (rule.enabled) {
      // 提取 URL 用于匹配
      const fullUrl = details.url

      // 检查是否匹配 URL 模式
      console.log('Redirect Cleaner: Checking rule:', rule.name, 'pattern:', rule.urlPattern, 'targetKey:', rule.targetKey)
      console.log('Redirect Cleaner: Pattern match result:', isUrlMatchPattern(fullUrl, rule.urlPattern))

      if (isUrlMatchPattern(fullUrl, rule.urlPattern)) {
        // 提取目标 URL
        const targetUrl = extractTargetUrl(details.url, rule.targetKey)
        console.log('Redirect Cleaner: Extracted target URL:', targetUrl)

        if (targetUrl) {
          // 重定向到目标 URL
          console.log('Redirect Cleaner: Redirecting to:', targetUrl)
          await browser.tabs.update(details.tabId, { url: targetUrl })
          break
        }
      }
    }
  }
}

// 初始化导航监听器
setupNavigationListener()

// 监听规则变化，重新设置监听器
redirectRules.value

// 当存储数据加载完成后，重新设置监听器
redirectRulesReady.then(() => {
  console.log('Redirect Cleaner: Storage loaded, rules:', redirectRules.value)
  setupNavigationListener()
})

let previousTabId = 0

// communication example: send previous tab title from background page
// see shim.d.ts for type declaration
browser.tabs.onActivated.addListener(async ({ tabId }) => {
  if (!previousTabId) {
    previousTabId = tabId
    return
  }

  let tab: Tabs.Tab

  try {
    tab = await browser.tabs.get(previousTabId)
    previousTabId = tabId
  }
  catch {
    return
  }

  // eslint-disable-next-line no-console
  console.log('previous tab', tab)
  sendMessage('tab-prev', { title: tab.title }, { context: 'content-script', tabId })
})

onMessage('get-current-tab', async () => {
  try {
    const tab = await browser.tabs.get(previousTabId)
    return { title: tab?.title }
  }
  catch {
    return { title: undefined }
  }
})
