const sqlite3 = require('sqlite3')
const { open } = require('sqlite')
const bcrypt = require('bcrypt')

const dbPath = './twitterClone.db'

const insertData = async () => {
  const db = await open({
    filename: dbPath,
    driver: sqlite3.Database,
  })

  const password1 = await bcrypt.hash("biden@123", 10)
  const password2 = await bcrypt.hash("modi@123", 10)
  const password3 = await bcrypt.hash("rahul@123", 10)

  // USERS
  await db.exec(`
    INSERT INTO user (name, username, password, gender) VALUES
    ('Joe Biden', 'JoeBiden', '${password1}', 'male'),
    ('Narendra Modi', 'NarendraModi', '${password2}', 'male'),
    ('Rahul Gandhi', 'RahulGandhi', '${password3}', 'male');
  `)

// FOLLOWERS
await db.exec(`
  INSERT INTO follower (follower_user_id, following_user_id) VALUES
  (1, 2),
  (1, 3),
  (2, 1),
  (3, 1);
`)

  // TWEETS
  // TWEETS
await db.exec(`
  INSERT INTO tweet (tweet, user_id, date_time) VALUES
  ('Hello World!', 2, '2021-04-07 14:50:19'),
  ('India is growing!', 2, '2021-04-08 10:00:00'),
  ('Learning Node.js', 3, '2021-04-09 12:30:00'),
  ('I am Joe Biden', 1, '2021-04-10 10:00:00'),
  ('Good morning America!', 1, '2021-04-11 09:00:00');
`)

  // REPLIES
  await db.exec(`
    INSERT INTO reply (tweet_id, reply, user_id, date_time) VALUES
    (1, 'Nice tweet!', 1, '2021-04-07 15:00:00'),
    (2, 'Great!', 1, '2021-04-08 11:00:00');
  `)

  // LIKES
  await db.exec(`
    INSERT INTO like (tweet_id, user_id, date_time) VALUES
    (1, 1, '2021-04-07 15:05:00'),
    (2, 1, '2021-04-08 11:05:00'),
    (3, 1, '2021-04-09 13:00:00');
  `)

  console.log("Sample data inserted")
}

insertData()