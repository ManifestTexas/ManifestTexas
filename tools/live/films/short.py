from film import *
b = 60 / 126 * 4; B = lambda n: n * b   # the ad for stories: a quarter of the length
f = Film('short', B(7) + 2.7, 'house', at=b, end=('manifesttexaslive.com/demo', 'The shows and people in this film are samples'))
f.say(.1, B(1.5) - .08, 'A live show.\nOn your phone.').full(0, B(1) + .1, 'cyber', 30, .12).full(B(1) - .12, B(1.5) + .12, 'temple', 30, .14)
f.say(B(1.5), B(3) - .08, 'Get a ticket.\nWatch from anywhere.').show(0, 't_form.jpg').tap(B(2) + .3, 195, 589).show(B(2) + .55, 't_room.jpg', 'push', .4).vid('club', 0, 55, 390, 219)
f.say(B(3), B(5) - .08, 'Or walk inside.\nNo headset needed.').full(B(3) - .15, B(4) + .05, 'canyon', 30, .16).full(B(4) - .15, B(5) + .2, 'crystal', 30, .16)
f.say(B(5), B(7) - .1, 'DJs compete.\nYou vote.').show(B(5) - .05, 'd_vote.jpg').cam(B(4.6), 1.3, 195, 330, .3).tap(B(5) + .95, 324, 272).show(B(5) + 1.07, 'd_voted.jpg', 'fade', .12).seq(B(6) - .3, [f'd_sc_{i:03}.jpg' for i in range(0, 108, 2)], 'fade', .15)
f.go()
