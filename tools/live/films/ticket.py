from film import *
f = Film('ticket', 18.1, 'velvet', at=0, end=('The virtual ticket', 'manifesttexaslive.com'))
f.say(.15, 3.0, 'The virtual ticket').say(3.0, 6.3, 'A name, an email,\nand the ticket is yours').say(6.3, 10.9, 'Watch live\nfrom anywhere').say(10.9, 15.4, 'Or walk into the room')
f.show(0, 't_page.jpg').tap(2.75, 303, 755).show(2.95, 't_form.jpg', 'fade', .3).cam(3.2, 1.3, 195, 440, .9).tap(5.6, 195, 589).cam(5.7, 1., 195, 395, .6)
f.show(6.2, 't_room.jpg', 'push', .5).vid('club', 0, 55, 390, 219).cam(6.8, 1.42, 195, 380, 1.).tap(10.5, 348, 28).cam(9.3, 1., 195, 395, .9)
f.full(10.7, 12.9, 'canyon', 30, .35).full(12.6, 15.8, 'cyber', 30, .35, last=True)
f.go()
