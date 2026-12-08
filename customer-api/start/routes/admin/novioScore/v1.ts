import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('generate-audio', 'NovioScoreController.generateAudio').as('generate-audio').middleware(['caseConverter']);
  Route.post('generate-video-props', 'NovioScoreController.getVideoProps').as('generate-video-props');
  Route.get('video-list/:customerId', 'NovioScoreController.getVideoListAdmin')
    .as('video-list')
    .middleware(['caseConverter']);
})
  .middleware(['adminAuth'])
  .prefix('admin/v1/novio-score')
  .as('admin.v1.novio-score');
