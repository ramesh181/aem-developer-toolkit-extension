chrome.runtime.onInstalled.addListener(() => {
    chrome.storage.local.get(['instances'], d => {
        if (!d.instances) chrome.storage.local.set({
            instances: [],
            activeInstance: null,
            catalogs: {},
            favorites: []
        })
    })
});