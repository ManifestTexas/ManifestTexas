from film import *
f = Film('social', 18.2, 'house', at=11.43, end=('Manifest Social', 'manifesttexaslive.com/friends'))
f.say(.15, 2.9, 'Manifest Social').say(2.9, 6.4, 'Your friends,\nat the show').say(6.4, 9.4, 'Stories for a day').say(9.4, 12.2, 'See who’s in\nthe room right now').say(12.2, 15.6, 'Share the night')
f.show(0, 's_feed.jpg').seq(3.0, [f's_sc_{i:02}.jpg' for i in range(45)]).seq(5.15, [f's_sc_{i:02}.jpg' for i in range(44, -1, -2)]).tap(6.15, 329, 174).show(6.4, 's_story.jpg', 'fade', .3).cam(6.6, 1.12, 195, 395, 2.6)
f.cam(9.2, 1.0, 195, 395, .4).show(9.4, 's_tonight.jpg', 'push', .45).cam(9.9, 1.4, 195, 330, .9).cam(11.8, 1., 195, 395, .5).show(12.2, 's_make.jpg', 'fade', .3).cam(12.7, 1.3, 195, 520, .9).tap(14.3, 195, 565).cam(15.0, 1., 195, 395, .6)
f.go()
