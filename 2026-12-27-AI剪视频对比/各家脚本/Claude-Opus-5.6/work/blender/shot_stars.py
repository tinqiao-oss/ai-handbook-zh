"""static star field used behind the presenter"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
a=args(); reset(); s=setup(1300,2100,a,exposure=0.35,glare=(1.0,0.35,0.6)); world_stars(0.62,(0.2,0.75,2.2)); camera((0,0,0),(0,1,0),46)
run(a,1,1,"stars")
