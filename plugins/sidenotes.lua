-- Turns <fn>...</fn> footnotes into Tufte-style sidenotes.
--
-- On wide screens the note floats into the right margin;
-- on narrow screens it is hidden behind a clickable number
-- (a CSS-only checkbox toggle, no JavaScript).
--
-- Sample config:
-- [widgets.sidenotes]
--   widget = "sidenotes"
--   section = "blog/"
--   footnote_selector = "fn"      # optional, defaults to "fn"

Plugin.require_version("4.0.0")

selector = config["footnote_selector"]
if not selector then
  selector = "fn"
end

notes = HTML.select(page, selector)

-- Notes alternate sides; the "sidenote-left" ones only move left on very wide screens
left = nil

index = 1
while notes[index] do
  note = notes[index]
  id = format("sidenote-%d", index)

  html = '<label for="' .. id .. '" class="margin-toggle sidenote-number"></label>'
  html = html .. '<input type="checkbox" id="' .. id .. '" class="margin-toggle"/>'
  cls = "sidenote"
  if left then
    cls = "sidenote sidenote-left"
    left = nil
  else
    left = 1
  end
  html = html .. '<span class="' .. cls .. '">' .. HTML.inner_html(note) .. '</span>'

  HTML.replace_element(note, HTML.parse(html))
  index = index + 1
end
