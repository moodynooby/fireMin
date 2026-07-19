const progressBar = {
  create: function () {
    var pbContainer = document.createElement('div')
    pbContainer.className = 'progress-bar-container'

    var pb = document.createElement('div')
    pb.className = 'progress-bar p0'
    pb.hidden = true
    pbContainer.appendChild(pb)

    return pbContainer
  },
  update: function (bar, status) {
    if (status === 'start') {
      var loadID = Date.now().toString()
      bar.setAttribute('loading', loadID)
      // Show indeterminate progress immediately
      bar.hidden = false
      requestAnimationFrame(function () {
        bar.className = 'progress-bar indeterminate'
      })
    } else if (status === 'progress') {
      // Show determinate progress if percentage is provided
      bar.hidden = false
      bar.className = 'progress-bar p50'
    } else {
      bar.setAttribute('loading', 'false')
      if (!bar.classList.contains('p0')) {
        bar.className = 'progress-bar p100'
        setTimeout(function () {
          bar.className = 'progress-bar p0'
          bar.hidden = true
        }, 300)
      }
    }
  }
}

module.exports = progressBar
