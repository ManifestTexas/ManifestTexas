from film import *
f = Film('booking', 18.4, 'house', at=0, end=('For venues', 'manifesttexaslive.com/book'))
f.say(.15, 3.0, 'For venues').say(3.0, 6.0, 'Pick a package').say(6.0, 9.4, 'Tell us the night').say(9.4, 12.2, 'Get your quote').say(12.2, 15.7, 'The crowd at home\ngoes up on your screen')
f.show(0, 'k_page.jpg').cam(3.0, 1.3, 195, 520, .9).tap(4.2, 31, 706).show(4.34, 'k_club.jpg', 'fade', .2).cam(5.7, 1., 195, 395, .6)
f.show(6.1, 'k_form.jpg', 'fade', .3).foot('k_page.jpg').scroll(6.1, 1610, 1.1).scroll(7.9, 2640, 1.0).tap(9.2, 195, 551).show(9.45, 'k_sent.jpg', 'push', .45).cam(10.2, 1.35, 195, 330, .9)
f.full(12.0, 16.1, [f'{D}/shot/k_wall.jpg'], 30, .4, last=True, clean=True)
f.go()
