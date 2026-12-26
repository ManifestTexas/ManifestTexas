from film import *
f = Film('lessons', 16.6, 'velvet', at=17.1, end=('Lessons', 'manifesttexaslive.com'))
f.say(.15, 3.0, 'Lessons').say(3.0, 6.0, 'Hear the track,\npart by part').say(6.0, 10.2, 'Make your own mix').say(10.2, 14.0, 'Raise your hand and ask')
V = ('club', 0, 141, 390, 219)
f.show(0, 'l_on.jpg').vid(*V).cam(3.0, 1.45, 195, 560, 1.0).tap(6.3, 282, 622).show(6.42, 'l_mine0_tall.jpg', 'fade', .15).vid(*V).tap(7.5, 56, 708).tap(7.9, 129, 708).tap(8.3, 204, 708).show(8.42, 'l_mine_tall.jpg', 'fade', .15).vid(*V).cam(9.6, 1., 195, 395, .7)
f.show(10.2, 'l_hand.jpg', 'fade', .35).cam(10.6, 1.35, 195, 560, .9).tap(12.8, 195, 742).cam(13.2, 1.0, 195, 395, .7)
f.go()
