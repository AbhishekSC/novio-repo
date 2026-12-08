const { Ignitor } = require('@adonisjs/core/build/src/Ignitor')
new Ignitor(__dirname).appRoot(__dirname).fire().then(async () => {
  const Mobile = use('App/Models/Mobile')
  const RewardsService = use('App/Services/RewardsService')
  const mobile = await Mobile.find('1778159279886849')
  const history = await RewardsService.getRewardsTransactionHistory(mobile, 1, 5)
  console.log(JSON.stringify(history.data || history, null, 2))
  process.exit(0)
})
