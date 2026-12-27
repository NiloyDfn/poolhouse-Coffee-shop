/**
 * Posts from the cafe's own Instagram, shown with Instagram's official embed.
 *
 * The photos and video stay on Instagram. Nothing is copied into this site,
 * the cafe's name stays on every post, and a post they delete disappears here
 * too. Once the cafe agrees to use the site, ask them for the original files.
 *
 * To add a post: open it in Instagram, Share > Copy link, and use the part
 * after /p/ or /reel/ as `code`. `home: true` puts it in the home page strip.
 */
export const PROFILE_URL = 'https://www.instagram.com/poolhousecoffee/'

export const POSTS = [
  { code: 'DhQ2wszTZfz', title: 'The sign on Franklin Street', home: true },
  { code: 'C10VXGUS_hx', title: 'Latte art in a blue cup', home: true },
  { code: 'B9vylMgAWEd', kind: 'video', title: 'A fresh roast in the drum', home: true },
  { code: 'B7XSmMfgSDP', title: 'The Reuben toastie', home: true },
  { code: 'B-v_6CYjGNa', title: 'Marble counter, pool light', home: true },
  { code: 'B5ZuZS0AMsv', title: 'Layered matcha', home: true },
  { code: 'CKcnyqeD9gA', title: 'Iced, with a slice of orange', home: true },
  { code: 'CuxsApovY7A', title: 'Takeaway outside the baths', home: true },
  { code: 'CGy-ZQgDwvf', title: 'Behind the counter' },
  { code: 'B36nH8pARJO', title: 'Rice paper rolls' },
  { code: 'B8uZep3gw2T', title: 'A seat by the plants' },
  { code: 'B8dMA1rgFXP', title: 'Cookie sandwiches' },
  { code: 'CGn5A1ADc5y', title: 'Filter, poured on the steps' },
  { code: 'CJ4jt0cjyWo', title: 'Iced coffee to go' },
  { code: 'B9FiB2ln3PK', title: 'Glazed doughnut' },
]

export const HOME_POSTS = POSTS.filter((post) => post.home)

/** The photo beside the About text. */
export const ABOUT_POST = POSTS.find((post) => post.code === 'CGy-ZQgDwvf')

export function postUrl(post) {
  return `https://www.instagram.com/${post.kind === 'video' ? 'reel' : 'p'}/${post.code}/`
}
