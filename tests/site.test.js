import test from 'node:test'
import assert from 'node:assert/strict'
import { closureLabel, getOpenStatus } from '../src/lib/time.js'
import { HOME_POSTS, POSTS, postUrl } from '../src/data/gallery.js'

const closure = { from: '2026-12-24', reopens: '2027-01-04' }

test('the holiday notice shows until the day the cafe reopens, in Melbourne time', () => {
  const at = (iso) => closureLabel(new Date(iso), closure)
  assert.equal(at('2026-12-23T12:00:00+11:00'), null)
  assert.equal(at('2026-12-28T09:00:00+11:00'), 'On holiday, back Monday 4 January')
  // 11:30pm on the 3rd in Melbourne is still closed; half an hour later is not.
  assert.equal(at('2027-01-03T23:30:00+11:00'), 'On holiday, back Monday 4 January')
  assert.equal(at('2027-01-04T00:00:00+11:00'), null)
})

test('a holiday overrides normal trading hours', () => {
  const mondayMorning = { day: 1, hour: 9, minute: 0 }
  assert.equal(getOpenStatus(mondayMorning, null).isOpen, true)
  assert.deepEqual(getOpenStatus(mondayMorning, 'On holiday'), { isOpen: false, label: 'On holiday' })
})

test('every gallery post has a title and a valid Instagram address', () => {
  for (const post of POSTS) {
    assert.ok(post.title, post.code)
    assert.match(postUrl(post), /^https:\/\/www\.instagram\.com\/(p|reel)\/[\w-]{11}\/$/)
  }
  assert.equal(new Set(POSTS.map((post) => post.code)).size, POSTS.length)
  assert.ok(HOME_POSTS.some((post) => post.kind === 'video'))
})
