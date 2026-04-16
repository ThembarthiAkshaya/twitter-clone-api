const express = require('express')
const app = express()
const path = require('path')
const sqlite3 = require('sqlite3')
const {open} = require('sqlite')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')

app.use(express.json())

let db = null
const dbPath = path.join(__dirname, 'twitterClone.db')
const initializeDBAndServer = async () => {
  try {
    db = await open({
      filename: dbPath,
      driver: sqlite3.Database,
    })
    app.listen(3000, () => {
      console.log('Server running on http://localhost:3000/')
    })
  } catch (e) {
    console.log(`DB Error:${e.message}`)
    process.exit(-1)
  }
}
initializeDBAndServer()

const authenticateToken = async (request, response, next) => {
  const authHeader = request.headers['authorization']
  let jwtToken
  if (authHeader !== undefined) {
    jwtToken = authHeader.split(' ')[1]
  }
  if (jwtToken === undefined) {
    response.status(401)
    response.send('Invalid JWT Token')
  } else {
    jwt.verify(jwtToken, 'MY_SECRET_TOKEN', async (error, payload) => {
      if (error) {
        response.status(401)
        response.send('Invalid JWT Token')
      } else {
        request.username = payload.username
        next()
      }
    })
  }
}

//Register API
app.post('/register/', async (request, response) => {
  const userDetails = request.body
  const {username, password, name, gender} = userDetails
  const hashedPassword = await bcrypt.hash(password, 10)
  const selectUserQuery = `
    SELECT username 
    FROM user
    WHERE username = '${username}';
    `
  const dbUser = await db.get(selectUserQuery)
  if (dbUser === undefined) {
    if (password.length < 6) {
      response.status(400)
      response.send('Password is too short')
    } else {
      const createUserQuery = `
            INSERT INTO user
            (name,username,password,gender)
            VALUES
            (
                '${name}',
                '${username}',
                '${hashedPassword}',
                '${gender}'
            )
            `
      await db.run(createUserQuery)
      response.send('User created successfully')
    }
  } else {
    response.status(400)
    response.send('User already exists')
  }
})

//Login API
app.post('/login/', async (request, response) => {
  const {username, password} = request.body
  const selectUserQuery = `
    SELECT *
    FROM user
    WHERE username = '${username}';
    `
  const dbUser = await db.get(selectUserQuery)
  if (dbUser !== undefined) {
    const isPasswordMatched = await bcrypt.compare(password, dbUser.password)
    if (isPasswordMatched) {
      const payload = {
        username: username,
      }
      const jwtToken = jwt.sign(payload, 'MY_SECRET_TOKEN')
      response.send({jwtToken})
    } else {
      response.status(400)
      response.send('Invalid password')
    }
  } else {
    response.status(400)
    response.send('Invalid user')
  }
})

//Latest Tweets of the user followed
app.get('/user/tweets/feed/', authenticateToken, async (request, response) => {
  const {username} = request

  const getUserIdQuery = `
    SELECT user_id FROM user WHERE username = '${username}';
  `
  const user = await db.get(getUserIdQuery)

  const query = `
    SELECT 
      user.username,
      tweet.tweet,
      tweet.date_time AS dateTime
    FROM follower
    INNER JOIN tweet 
      ON follower.following_user_id = tweet.user_id
    INNER JOIN user 
      ON tweet.user_id = user.user_id
    WHERE follower.follower_user_id = ${user.user_id}
    ORDER BY tweet.date_time DESC
    LIMIT 4;
  `

  const dbResponse = await db.all(query)
  response.send(dbResponse)
})

//user following list API
app.get('/user/following/', authenticateToken, async (request, response) => {
  const {username} = request

  const getUserIdQuery = `
    SELECT user_id FROM user WHERE username = '${username}';
  `
  const user = await db.get(getUserIdQuery)

  const query = `
    SELECT 
      user.name AS name
    FROM follower
    INNER JOIN user 
    ON follower.following_user_id = user.user_id
    WHERE follower.follower_user_id = ${user.user_id};
  `

  const dbResponse = await db.all(query)
  response.send(dbResponse)
})

//user followers list API
app.get('/user/followers/', authenticateToken, async (request, response) => {
  const {username} = request

  const getUserIdQuery = `
    SELECT user_id FROM user WHERE username = '${username}';
  `
  const user = await db.get(getUserIdQuery)

  const query = `
    SELECT 
      user.name AS name
    FROM follower
    INNER JOIN user 
    ON follower.follower_user_id = user.user_id
    WHERE follower.following_user_id = ${user.user_id};
  `

  const dbResponse = await db.all(query)
  response.send(dbResponse)
})

//Requesting tweet the user is following API
app.get('/tweets/:tweetId/', authenticateToken, async (request, response) => {
  const {username} = request
  const {tweetId} = request.params

  const getUserIdQuery = `
    SELECT user_id
    FROM user
    WHERE username = '${username}';
  `
  const user = await db.get(getUserIdQuery)

  const query = `
    SELECT 
      tweet.tweet,
      COUNT(DISTINCT like.like_id) AS likes,
      COUNT(DISTINCT reply.reply_id) AS replies,
      tweet.date_time AS dateTime
    FROM tweet
    INNER JOIN follower 
      ON tweet.user_id = follower.following_user_id
    LEFT JOIN like 
      ON tweet.tweet_id = like.tweet_id
    LEFT JOIN reply 
      ON tweet.tweet_id = reply.tweet_id
    WHERE 
      follower.follower_user_id = ${user.user_id}
      AND tweet.tweet_id = ${tweetId}
    GROUP BY tweet.tweet_id;
  `

  const dbResponse = await db.get(query)

  if (dbResponse === undefined) {
    response.status(401)
    response.send('Invalid Request')
  } else {
    response.send(dbResponse)
  }
})

//get usernames of liked tweet API
app.get(
  '/tweets/:tweetId/likes/',
  authenticateToken,
  async (request, response) => {
    const {username} = request
    const {tweetId} = request.params

    const getUserIdQuery = `
    SELECT user_id FROM user WHERE username = '${username}';
  `
    const user = await db.get(getUserIdQuery)

    //Step 1: Validate access
    const validateQuery = `
    SELECT *
    FROM tweet
    INNER JOIN follower 
    ON tweet.user_id = follower.following_user_id
    WHERE 
      follower.follower_user_id = ${user.user_id}
      AND tweet.tweet_id = ${tweetId};
  `
    const valid = await db.get(validateQuery)

    if (valid === undefined) {
      response.status(401)
      response.send('Invalid Request')
      return
    }

    //Step 2: Get likes
    const likesQuery = `
    SELECT user.username
    FROM like
    INNER JOIN user 
    ON like.user_id = user.user_id
    WHERE like.tweet_id = ${tweetId};
  `

    const dbResponse = await db.all(likesQuery)

    const likesList = dbResponse.map(each => each.username)

    response.send({likes: likesList})
  },
)

//GET List of Replies of a tweet API
app.get(
  '/tweets/:tweetId/replies/',
  authenticateToken,
  async (request, response) => {
    const {username} = request
    const {tweetId} = request.params
    const userIdQuery = `
  SELECT user_id
  from user
  where username = '${username}';
  `
    const user = await db.get(userIdQuery)

    //verify following or not
    const validateQuery = `
  SELECT 
  *
  FROM follower
  inner join tweet
  on follower.following_user_id = tweet.user_id
  where follower.follower_user_id = ${user.user_id}
  AND tweet.tweet_id = ${tweetId};
  `
    const validate = await db.get(validateQuery)
    if (validate === undefined) {
      response.status(401)
      response.send('Invalid Request')
      return
    }

    const getRepliesListQuery = `
  select
  user.name as name,
  reply.reply
  from reply
  inner join user 
  on reply.user_id = user.user_id
  where tweet_id = ${tweetId}
  `
    const listOfReplies = await db.all(getRepliesListQuery)
    response.send({replies: listOfReplies})
  },
)

//get user tweets api
app.get('/user/tweets/', authenticateToken, async (request, response) => {
  const {username} = request

  const getUserIdQuery = `
    SELECT user_id
    FROM user
    WHERE username = '${username}';
  `
  const user = await db.get(getUserIdQuery)

  const getAllTweetsQuery = `
    SELECT 
      tweet.tweet,
      COUNT(DISTINCT reply.reply_id) AS replies,
      COUNT(DISTINCT like.like_id) AS likes,
      tweet.date_time AS dateTime
    FROM tweet
    LEFT JOIN like
      ON tweet.tweet_id = like.tweet_id
    LEFT JOIN reply
      ON tweet.tweet_id = reply.tweet_id
    WHERE tweet.user_id = ${user.user_id}
    GROUP BY tweet.tweet_id
    ORDER BY tweet.date_time DESC;
  `

  const dbResponse = await db.all(getAllTweetsQuery)
  response.send(dbResponse)
})

//user tweets API
app.post('/user/tweets/', authenticateToken, async (request, response) => {
  const {username} = request
  const {tweet} = request.body
  const date = new Date()
  const currentDate = `${date.getDate()}- ${date.getMonth()} - ${date.getFullYear()} ${date.getHours()}:${date.getMinutes()}:${date.getMilliseconds()}`
  console.log(date)
  const getUserIdQuery = `
  select user_id from user where username = '${username}';
  `
  const user = await db.get(getUserIdQuery)

  const addTweetQuery = `
  insert into tweet
  (tweet,user_id,date_time)
  values
  (
    '${tweet}',
    ${user.user_id},
    '${currentDate}'
  );
  `
  await db.run(addTweetQuery)
  response.send('Created a Tweet')
})

//Delete Tweet API
app.delete(
  '/tweets/:tweetId/',
  authenticateToken,
  async (request, response) => {
    const {username} = request
    const {tweetId} = request.params

    const getUserIdQuery = `
      SELECT user_id
      FROM user
      WHERE username = '${username}';
    `
    const user = await db.get(getUserIdQuery)

    //Correct validation
    const validateQuery = `
      SELECT *
      FROM tweet
      WHERE tweet_id = ${tweetId}
        AND user_id = ${user.user_id};
    `
    const tweet = await db.get(validateQuery)

    if (tweet === undefined) {
      response.status(401)
      response.send('Invalid Request')
    } else {
      //Correct delete
      const deleteQuery = `
        DELETE FROM tweet
        WHERE tweet_id = ${tweetId};
      `
      await db.run(deleteQuery)

      response.send('Tweet Removed')
    }
  },
)

module.exports = app
