const { log } = require('console')
let express = require('express')
let app = express()
let path=require('path')

app.use(express.json())
app.use(express.urlencoded({extended:true}))

let userRoutes= require('./Routes/user')
let adminRoutes= require('./Routes/admin')

app.set('views',path.join(__dirname,'views'))
app.set('view engine','hbs')
app.use(express.static('public'))

app.get('/',(req,res)=>{
    res.send('Hello users')
})

app.use('/user',userRoutes)
app.use('/admin',adminRoutes)

app.listen(3000,()=>{
    console.log("Server is running");
    
})