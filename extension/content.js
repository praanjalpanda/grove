// bridge between the Grove page and the extension; only talks to its own window
const post = (type, extra) => window.postMessage({ from: 'grove-ext', type, ...extra }, location.origin)

addEventListener('message', e => {
  if (e.source !== window || e.data?.from !== 'grove-app') return
  const { type, state } = e.data
  if (type === 'ping') post('hello')
  if (type === 'state') chrome.runtime.sendMessage({ type: 'state', state })
  if (type === 'usage') chrome.runtime.sendMessage({ type: 'usage' }, usage => post('usage', { usage }))
})
post('hello')
