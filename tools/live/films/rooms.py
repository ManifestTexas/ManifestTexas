from film import *
f = Film('rooms', 18.6, 'house', at=1.905, end=('The rooms', 'manifesttexaslive.com/vr')); b = 1.905
f.say(.15, 2.86, 'The rooms').say(2.95, 2.95 + 2 * b, 'Walk into the show').say(2.95 + 2 * b, 2.95 + 4 * b, 'Dance, wave,\nmeet who’s next to you').say(2.95 + 4 * b, 2.95 + 5 * b, 'Pick your spot').say(2.95 + 5 * b, 16.0, 'On your phone.\nNothing to install.')
f.show(0, 't_room.jpg').vid('club', 0, 55, 390, 219).tap(2.45, 358, 28).show(3, 'r_canyon.jpg').cam(12.9, 1.0, 195, 395, .1)
for i, n in enumerate(('canyon', 'cyber', 'sun', 'neon', 'crystal')): f.full(2.95 + i * b - .2, 2.95 + (i + 1) * b + (.35 if i == 4 else .05), n, 30, .2)
f.go()
