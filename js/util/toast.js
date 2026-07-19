const toast = {
  container: null,
  createContainer: function () {
    if (toast.container) return
    toast.container = document.createElement('div')
    toast.container.id = 'toast-container'
    document.body.appendChild(toast.container)
  },
  show: function (message, options = {}) {
    toast.createContainer()

    var el = document.createElement('div')
    el.className = 'toast'

    if (options.type) {
      el.classList.add('toast-' + options.type)
    }

    var text = document.createElement('span')
    text.className = 'toast-text'
    text.textContent = message
    el.appendChild(text)

    if (options.action) {
      var actionBtn = document.createElement('button')
      actionBtn.className = 'toast-action'
      actionBtn.textContent = options.action.label
      actionBtn.addEventListener('click', function (e) {
        e.stopPropagation()
        options.action.handler()
        toast.dismiss(el)
      })
      el.appendChild(actionBtn)
    }

    if (options.dismissible !== false) {
      el.addEventListener('click', function () {
        toast.dismiss(el)
      })
    }

    toast.container.appendChild(el)

    requestAnimationFrame(function () {
      el.classList.add('toast-visible')
    })

    var duration = options.duration || 3000
    if (duration > 0) {
      setTimeout(function () {
        toast.dismiss(el)
      }, duration)
    }

    return el
  },
  dismiss: function (el) {
    if (!el || !el.parentNode) return
    el.classList.remove('toast-visible')
    el.classList.add('toast-exit')
    setTimeout(function () {
      if (el.parentNode) {
        el.parentNode.removeChild(el)
      }
    }, 200)
  }
}

module.exports = toast
