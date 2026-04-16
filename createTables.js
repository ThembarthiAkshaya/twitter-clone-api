const sqlite3 = require('sqlite3')
const { open } = require('sqlite')

const dbPath = './twitterClone.db'

const createTables = async () => {
  const db = await open({
    filename: dbPath,
    driver: sqlite3.Database,
  })

  // USER TABLE
  await db.exec(`
    CREATE TABLE IF NOT EXISTS user (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      username TEXT UNIQUE,
      password TEXT,
      gender TEXT
    );
  `)

  // FOLLOWER TABLE
  await db.exec(`
    CREATE TABLE IF NOT EXISTS follower (
      follower_id INTEGER PRIMARY KEY AUTOINCREMENT,
      follower_user_id INTEGER,
      following_user_id INTEGER
    );
  `)

  // TWEET TABLE
  await db.exec(`
    CREATE TABLE IF NOT EXISTS tweet (
      tweet_id INTEGER PRIMARY KEY AUTOINCREMENT,
      tweet TEXT,
      user_id INTEGER,
      date_time DATETIME
    );
  `)

  // REPLY TABLE
  await db.exec(`
    CREATE TABLE IF NOT EXISTS reply (
      reply_id INTEGER PRIMARY KEY AUTOINCREMENT,
      tweet_id INTEGER,
      reply TEXT,
      user_id INTEGER,
      date_time DATETIME
    );
  `)

  // LIKE TABLE
  await db.exec(`
    CREATE TABLE IF NOT EXISTS like (
      like_id INTEGER PRIMARY KEY AUTOINCREMENT,
      tweet_id INTEGER,
      user_id INTEGER,
      date_time DATETIME
    );
  `)

  console.log("Tables created successfully")
}

createTables()