from film import *
f = Film('judges', 18.7, 'velvet', at=8.6, end=('The Judges’ Chamber', 'manifesttexaslive.com'))
f.say(.15, 3.1, 'The Judges’ Chamber').say(3.1, 5.9, 'One private link.\nNo login.').say(5.9, 8.7, 'Blind rounds.\nYou score what you hear.').say(8.7, 11.4, 'The scores flip up\non every phone').say(11.4, 16.0, 'And on the big screens\nin the room')
V = ('club', 0, 545, 390, 219)
f.show(0, 'j_open.jpg').vid(*V).tap(6.9, 267, 406).show(7.02, 'j_saved.jpg', 'fade', .12).vid(*V)
f.cam(3.2, 1.12, 195, 330, 2.4).cam(5.9, 1.55, 195, 400, .9).cam(8.4, 1., 195, 395, .7)
f.seq(8.7, [f'j_scores_{i:03}.jpg' for i in range(162)], 'push', .5).vid('club', 0, 55, 390, 219).cam(9.3, 1.5, 195, 330, 1.)
f.full(11.2, 16.4, clips('chamber')[28:], 30, .4, last=True)
f.go()
