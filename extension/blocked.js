chrome.storage.local.get('state').then(({ state }) => {
  const until = state?.active?.until
  if (until > Date.now()) document.getElementById('why').textContent = `Your focus session ends in about ${Math.ceil((until - Date.now()) / 60000)} minutes.`
  else document.getElementById('why').textContent = 'A scheduled focus block is on.'
})
