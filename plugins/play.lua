-- Turns <play src="yt:VIDEOID" from="1:20" to="2:00"></play> into an inline "play button".
--
-- The first chip for each recording also inserts that recording's player (an official
-- YouTube / Spotify embed) right below its paragraph; the player is always visible.
-- With JavaScript, /blog.js makes later chips seek that player to `from` and stop at `to`.
-- Nothing is hosted on this site.
--
-- Sample config:
-- [widgets.play]
--   widget = "play"
--   section = "blog/"

Plugin.require_version("4.0.0")

function to_seconds(t)
  local parts = Regex.split(t, ":")
  local total = 0
  local i = 1
  while parts[i] do
    total = total * 60 + String.to_number(String.trim(parts[i]))
    i = i + 1
  end
  return total
end

function enclosing_p(elem)
  local e = elem
  while e do
    if HTML.get_tag_name(e) == "p" then
      return e
    end
    e = HTML.parent(e)
  end
  return nil
end

seen = {}

chips = HTML.select(page, "play")

index = 1
while chips[index] do
  chip = chips[index]

  src = HTML.get_attribute(chip, "src")
  from = HTML.get_attribute(chip, "from")
  to = HTML.get_attribute(chip, "to")

  if not src then
    Plugin.fail("<play> element is missing the src attribute")
  end
  if not from then
    from = "0:00"
  end

  parts = Regex.split(src, ":")
  kind = parts[1]
  id = parts[2]
  from_sec = to_seconds(from)

  if kind == "yt" then
    href = "https://www.youtube.com/watch?v=" .. id .. "&amp;t=" .. format("%d", from_sec) .. "s"
  else
    if kind == "sp" then
      href = "https://open.spotify.com/track/" .. id
    else
      Plugin.fail("<play> src must start with yt: or sp:")
    end
  end

  if to then
    label = from .. "–" .. to
    to_attr = ' data-to="' .. format("%d", to_seconds(to)) .. '"'
  else
    label = from .. "–end"
    to_attr = ""
  end

  html = '<a class="play-chip" href="' .. href .. '" data-kind="' .. kind .. '" data-id="' .. id .. '"'
  html = html .. ' data-from="' .. format("%d", from_sec) .. '"' .. to_attr
  html = html .. '>&#9654;&#xFE0E; ' .. label .. '</a>'

  -- First chip for this recording: add its always-visible player after the paragraph
  if not seen[src] then
    seen[src] = 1
    para = enclosing_p(chip)
    if para then
      if kind == "yt" then
        player = '<div class="play-embed play-yt" data-key="' .. src .. '">'
        player = player .. '<iframe src="https://www.youtube-nocookie.com/embed/' .. id
        player = player .. '?rel=0&amp;modestbranding=1&amp;start=' .. format("%d", from_sec) .. '"'
        player = player .. ' title="YouTube recording" loading="lazy"'
        player = player .. ' allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>'
      else
        player = '<div class="play-embed play-sp" data-key="' .. src .. '" data-id="' .. id .. '">'
        player = player .. '<div class="play-mount"></div>'
      end
      player = player .. '</div>'
      HTML.insert_after(para, HTML.parse(player))
    end
  end

  HTML.replace_element(chip, HTML.parse(html))
  index = index + 1
end
