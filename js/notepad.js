var settings = require('util/settings/settings.js')
var modalMode = require('modalMode.js')
var keybindings = require('keybindings.js')
var bangsPlugin = require('searchbar/bangsPlugin.js')
var searchbarPlugins = require('searchbar/searchbarPlugins.js')

const notepad = {
  editor: null,
  currentNote: null,
  notes: [],
  saveTimeout: null,

  initialize: function () {
    // register keyboard shortcut
    keybindings.defineShortcut('openNotepad', function () {
      notepad.toggle()
    })

    // register bang command
    bangsPlugin.registerCustomBang({
      phrase: '!notes',
      snippet: 'Open the built-in notepad',
      icon: 'carbon:notebook',
      isAction: true,
      fn: function () {
        notepad.show()
      }
    })

    // load notes from disk
    notepad.loadNotes()
  },

  toggle: function () {
    if (notepad.isOpen()) {
      notepad.hide()
    } else {
      notepad.show()
    }
  },

  isOpen: function () {
    var el = document.getElementById('notepad-viewer')
    return el && !el.hidden
  },

  show: function () {
    var el = document.getElementById('notepad-viewer')
    if (!el) return

    el.hidden = false
    modalMode.toggle(true, { onDismiss: notepad.hide.bind(notepad) })

    // initialize editor if not already done
    if (!notepad.editor) {
      notepad.initEditor()
    }

    // show note list
    notepad.renderNoteList()
  },

  hide: function () {
    var el = document.getElementById('notepad-viewer')
    if (el) el.hidden = true
    modalMode.toggle(false)
  },

  initEditor: function () {
    var editorEl = document.getElementById('notepad-editor-content')
    if (!editorEl) return

    try {
      var { Editor } = require('@tiptap/core')
      var StarterKit = require('@tiptap/starter-kit').default
      var Placeholder = require('@tiptap/extension-placeholder').default

      notepad.editor = new Editor({
        element: editorEl,
        extensions: [
          StarterKit,
          Placeholder.configure({
            placeholder: 'Start writing...'
          })
        ],
        content: '',
        onUpdate: function ({ editor }) {
          notepad.onContentChange(editor.getHTML())
        }
      })
    } catch (e) {
      // fallback to simple textarea
      editorEl.innerHTML = '<textarea id="notepad-fallback" style="width:100%;height:100%;border:none;outline:none;resize:none;font-size:16px;line-height:1.6;padding:1rem;"></textarea>'
      var textarea = document.getElementById('notepad-fallback')
      textarea.addEventListener('input', function () {
        notepad.onContentChange(textarea.value)
      })
    }
  },

  onContentChange: function (content) {
    if (!notepad.currentNote) return

    notepad.currentNote.content = content
    notepad.currentNote.updatedAt = Date.now()

    // debounce save
    clearTimeout(notepad.saveTimeout)
    notepad.saveTimeout = setTimeout(function () {
      notepad.saveNote(notepad.currentNote)
    }, 2000)
  },

  renderNoteList: function () {
    var listEl = document.getElementById('notepad-notes-list')
    if (!listEl) return

    listEl.innerHTML = ''

    notepad.notes
      .sort(function (a, b) { return b.updatedAt - a.updatedAt })
      .forEach(function (note) {
        var item = document.createElement('div')
        item.className = 'notepad-note-item'
        if (notepad.currentNote && notepad.currentNote.id === note.id) {
          item.classList.add('active')
        }

        var title = document.createElement('div')
        title.className = 'notepad-note-title'
        title.textContent = note.title || 'Untitled'

        var date = document.createElement('div')
        date.className = 'notepad-note-date'
        date.textContent = new Date(note.updatedAt).toLocaleDateString()

        item.appendChild(title)
        item.appendChild(date)

        item.addEventListener('click', function () {
          notepad.openNote(note.id)
        })

        listEl.appendChild(item)
      })
  },

  openNote: function (noteId) {
    var note = notepad.notes.find(function (n) { return n.id === noteId })
    if (!note) return

    notepad.currentNote = note

    if (notepad.editor) {
      notepad.editor.commands.setContent(note.content || '')
    } else {
      var textarea = document.getElementById('notepad-fallback')
      if (textarea) textarea.value = note.content || ''
    }

    // update title
    var titleEl = document.getElementById('notepad-current-title')
    if (titleEl) titleEl.textContent = note.title || 'Untitled'

    notepad.renderNoteList()
  },

  createNote: function () {
    var note = {
      id: 'note-' + Date.now(),
      title: 'New Note',
      content: '',
      createdAt: Date.now(),
      updatedAt: Date.now()
    }

    notepad.notes.push(note)
    notepad.saveAllNotes()
    notepad.openNote(note.id)
    notepad.renderNoteList()
  },

  deleteNote: function (noteId) {
    notepad.notes = notepad.notes.filter(function (n) { return n.id !== noteId })
    notepad.saveAllNotes()

    if (notepad.currentNote && notepad.currentNote.id === noteId) {
      notepad.currentNote = notepad.notes[0] || null
      if (notepad.currentNote) {
        notepad.openNote(notepad.currentNote.id)
      } else {
        if (notepad.editor) {
          notepad.editor.commands.setContent('')
        }
      }
    }

    notepad.renderNoteList()
  },

  saveNote: function (note) {
    notepad.saveAllNotes()
  },

  saveAllNotes: function () {
    try {
      var notesPath = window.globalArgs['user-data-path'] + '/notes.json'
      fs.writeFileSync(notesPath, JSON.stringify(notepad.notes, null, 2))
    } catch (e) {
      console.warn('Failed to save notes:', e)
    }
  },

  loadNotes: function () {
    try {
      var notesPath = window.globalArgs['user-data-path'] + '/notes.json'
      var data = fs.readFileSync(notesPath, 'utf-8')
      notepad.notes = JSON.parse(data)
    } catch (e) {
      notepad.notes = []
    }
  },

  exportNote: function () {
    if (!notepad.currentNote) return

    var content = notepad.currentNote.content
    // convert HTML to simple text (basic)
    var text = content.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ')

    var blob = new Blob([text], { type: 'text/plain' })
    var url = URL.createObjectURL(blob)
    var a = document.createElement('a')
    a.href = url
    a.download = (notepad.currentNote.title || 'note') + '.txt'
    a.click()
    URL.revokeObjectURL(url)
  }
}

module.exports = notepad
