var anime = require('animejs')

var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

var animations = {
  slideDown: function (el, options) {
    if (prefersReducedMotion) {
      el.hidden = false
      return Promise.resolve()
    }
    el.hidden = false
    el.style.opacity = '0'
    el.style.transform = 'translateY(-8px)'
    return anime.animate(el, {
      opacity: [0, 1],
      translateY: [-8, 0],
      duration: options && options.duration || 150,
      ease: 'outQuad'
    }).finished
  },
  slideUp: function (el, options) {
    if (prefersReducedMotion) {
      el.hidden = true
      return Promise.resolve()
    }
    return anime.animate(el, {
      opacity: [1, 0],
      translateY: [0, -8],
      duration: options && options.duration || 120,
      ease: 'inQuad'
    }).finished.then(function () {
      el.hidden = true
    })
  },
  slideInBottom: function (el, options) {
    if (prefersReducedMotion) {
      el.hidden = false
      return Promise.resolve()
    }
    el.hidden = false
    el.style.opacity = '0'
    el.style.transform = 'translateY(100%)'
    return anime.animate(el, {
      opacity: [0, 1],
      translateY: ['100%', '0%'],
      duration: options && options.duration || 200,
      ease: 'outQuad'
    }).finished
  },
  slideOutBottom: function (el, options) {
    if (prefersReducedMotion) {
      el.hidden = true
      return Promise.resolve()
    }
    return anime.animate(el, {
      opacity: [1, 0],
      translateY: ['0%', '100%'],
      duration: options && options.duration || 150,
      ease: 'inQuad'
    }).finished.then(function () {
      el.hidden = true
    })
  },
  fadeIn: function (el, options) {
    if (prefersReducedMotion) {
      el.style.opacity = '1'
      return Promise.resolve()
    }
    el.style.opacity = '0'
    return anime.animate(el, {
      opacity: [0, 1],
      duration: options && options.duration || 150,
      ease: 'outQuad'
    }).finished
  },
  fadeOut: function (el, options) {
    if (prefersReducedMotion) {
      el.style.opacity = '0'
      return Promise.resolve()
    }
    return anime.animate(el, {
      opacity: [1, 0],
      duration: options && options.duration || 120,
      ease: 'inQuad'
    }).finished
  },
  scaleIn: function (el, options) {
    if (prefersReducedMotion) {
      el.hidden = false
      el.style.opacity = '1'
      return Promise.resolve()
    }
    el.hidden = false
    el.style.opacity = '0'
    el.style.transform = 'scale(0.95)'
    return anime.animate(el, {
      opacity: [0, 1],
      scale: [0.95, 1],
      duration: options && options.duration || 150,
      ease: 'outQuad'
    }).finished
  },
  scaleOut: function (el, options) {
    if (prefersReducedMotion) {
      el.hidden = true
      return Promise.resolve()
    }
    return anime.animate(el, {
      opacity: [1, 0],
      scale: [1, 0.95],
      duration: options && options.duration || 120,
      ease: 'inQuad'
    }).finished.then(function () {
      el.hidden = true
    })
  }
}

module.exports = animations
