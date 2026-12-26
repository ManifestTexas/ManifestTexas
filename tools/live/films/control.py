from film import *
f = Film('control', 18.4, 'jungle', at=0, end=('The control room', 'manifesttexaslive.com'))
f.say(.15, 2.9, 'The control room').say(2.9, 6.2, 'One button\nfor what’s next').say(6.2, 9.4, 'Votes and scores,\nas they come in').say(9.4, 12.4, 'Then crown the winner').say(12.4, 15.8, 'It watches itself,\nand emails you')
f.show(0, 'o_show.jpg').show(2.9, 'o_night.jpg', 'fade', .3).cam(3.2, 1.35, 195, 560, 1.).tap(4.9, 134, 694).show(5.05, 'o_on.jpg', 'fade', .2).cam(5.4, 1.35, 195, 330, .9)
f.show(6.9, 'o_on2.jpg', 'fade', .25).show(9.4, 'o_stand.jpg', 'push', .45).cam(9.5, 1.35, 195, 330, .6).tap(11.3, 121, 493).cam(12.0, 1., 195, 395, .5)
f.show(12.4, 'o_health.jpg', 'push', .45).cam(13.0, 1.28, 195, 330, .9).cam(15.2, 1., 195, 395, .6)
f.go()
